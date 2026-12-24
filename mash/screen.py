"""A model of what the wrapped app has drawn.

It lets us read the app's own UI (is this the prompt? which level is it on?)
and put back whatever the animation covered.
"""
import itertools
import re

import pyte
from pyte.graphics import FG_BG_256

ANSI = ["black", "red", "green", "brown", "blue", "magenta", "cyan", "white"]
FG = {"default": "39"}
BG = {"default": "49"}
for _i, _name in enumerate(ANSI):
    FG[_name], BG[_name] = str(30 + _i), str(40 + _i)
    FG["bright" + _name], BG["bright" + _name] = str(90 + _i), str(100 + _i)

# Sequences pyte would misread as text or as something else.
_UNSUPPORTED = re.compile(r"\x1b\[[<=>][0-9;:]*[ -/]*[@-~]|\x1b[P_^X].*?\x1b\\", re.S)
_COLON_SGR = re.compile(r"\x1b\[[0-9;:]*:[0-9;:]*m")


def _fix_colons(match):
    params = []
    for param in match.group()[2:-1].split(";"):
        bits = param.split(":")
        if bits[0] in ("38", "48", "58") and len(bits) > 2:
            kind = bits[1]
            params += [bits[0], kind] + (bits[-3:] if kind == "2" else bits[2:3])
        else:
            params.append("24" if bits == ["4", "0"] else bits[0])
    return "\x1b[" + ";".join(params) + "m"


class Screen(pyte.Screen):
    """pyte.Screen plus the alternate screen, scrolling, and dim text.

    pyte has no dim attribute, so `blink` stands in for it.
    """

    def set_mode(self, *modes, **kwargs):
        super().set_mode(*modes, **kwargs)
        if kwargs.get("private") and {47, 1047, 1049} & set(modes):
            self.erase_in_display(2)

    def reset_mode(self, *modes, **kwargs):
        super().reset_mode(*modes, **kwargs)
        if kwargs.get("private") and {47, 1047, 1049} & set(modes):
            self.erase_in_display(2)

    def _scroll(self, count, step):
        top, bottom = self.margins or (0, self.lines - 1)
        saved = self.cursor.y, self.cursor.x
        self.cursor.y = bottom if step > 0 else top
        for _ in range(min(count or 1, self.lines)):
            self.index() if step > 0 else self.reverse_index()
        self.cursor.y, self.cursor.x = saved

    def scroll_up(self, count=1, **_):
        self._scroll(count, 1)

    def scroll_down(self, count=1, **_):
        self._scroll(count, -1)

    def select_graphic_rendition(self, *attrs, **_):
        attrs, style = list(attrs) or [0], {}
        while attrs:
            code = attrs.pop(0)
            if code == 0:
                style = self.default_char._asdict()
                style.pop("data")
            elif code in (38, 48, 58):
                kind = attrs.pop(0) if attrs else None
                color = None
                if kind == 5 and attrs:
                    color = FG_BG_256[min(attrs.pop(0), 255)]
                elif kind == 2 and len(attrs) >= 3:
                    color = "%02x%02x%02x" % tuple(min(attrs.pop(0), 255) for _ in "rgb")
                if color and code != 58:
                    style["fg" if code == 38 else "bg"] = color
            elif 30 <= code <= 37:
                style["fg"] = ANSI[code - 30]
            elif 40 <= code <= 47:
                style["bg"] = ANSI[code - 40]
            elif 90 <= code <= 97:
                style["fg"] = "bright" + ANSI[code - 90]
            elif 100 <= code <= 107:
                style["bg"] = "bright" + ANSI[code - 100]
            elif code == 22:
                style.update(bold=False, blink=False)
            elif code in _SGR:
                style.update(_SGR[code])
        self.cursor.attrs = self.cursor.attrs._replace(**style)

    # -- reading ---------------------------------------------------------

    def row(self, y):
        line = self.buffer[y]
        return "".join(line[x].data for x in range(self.columns)).rstrip()

    def rows(self):
        return [self.row(y) for y in range(self.lines)]

    def snapshot(self, y0, y1):
        return [[self.buffer[y][x] for x in range(self.columns)] for y in range(y0, y1)]


_SGR = {
    1: {"bold": True}, 2: {"blink": True}, 3: {"italics": True}, 4: {"underscore": True},
    7: {"reverse": True}, 9: {"strikethrough": True}, 23: {"italics": False},
    24: {"underscore": False}, 27: {"reverse": False}, 29: {"strikethrough": False},
    39: {"fg": "default"}, 49: {"bg": "default"},
}


class Stream(pyte.Stream):
    csi = {**pyte.Stream.csi, "S": "scroll_up", "T": "scroll_down"}
    events = frozenset(itertools.chain(pyte.Stream.events, ["scroll_up", "scroll_down"]))


class Terminal:
    """Feeds app output to the model, in whole escape sequences."""

    def __init__(self, columns, lines):
        self.screen = Screen(columns, lines)
        self.stream = Stream(self.screen)

    def feed(self, data):
        text = data.decode("utf-8", "replace")
        text = _COLON_SGR.sub(_fix_colons, _UNSUPPORTED.sub("", text))
        try:
            self.stream.feed(text)
        except Exception:  # a parser quirk must never take the session down
            self.stream = Stream(self.screen)


_COMPLETE = re.compile(
    rb"\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)"
    rb"|[P_^X].*?\x1b\\|[ -/]+[0-~]|[^\[\]P_^X\x1b -/])", re.S)


def split_complete(data):
    """Split output so the first part never ends inside a sequence or character."""
    start = 0
    while True:
        start = data.find(b"\x1b", start)
        if start < 0:
            break
        match = _COMPLETE.match(data, start)
        if not match:
            if len(data) - start > 1 << 16:  # not a real sequence; let it through
                break
            return data[:start], data[start:]
        start = match.end()
    for back in range(1, min(4, len(data)) + 1):
        byte = data[-back]
        if byte & 0xC0 == 0x80:
            continue
        need = 4 if byte >= 0xF0 else 3 if byte >= 0xE0 else 2 if byte >= 0xC0 else 1
        if need > back:
            return data[:-back], data[-back:]
        break
    return data, b""
