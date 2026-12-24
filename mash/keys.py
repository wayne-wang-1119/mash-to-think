"""Turn raw terminal input into a few kinds of token.

Only a bare Enter matters to us. Everything else is forwarded untouched, so
the parser just needs to know where one key ends and the next begins.
"""
import re

ENTER, ESC, KEY, PASSIVE = "enter", "esc", "key", "passive"

PASTE_START, PASTE_END = b"\x1b[200~", b"\x1b[201~"

# One complete escape sequence: CSI, SS3, OSC, DCS/APC/PM/SOS, or Alt+key.
SEQUENCE = re.compile(
    rb"\x1b(?:\[[0-?]*[ -/]*[@-~]|O[ -~]|\][^\x07\x1b]*(?:\x07|\x1b\\)"
    rb"|[P_^X][^\x1b]*\x1b\\|[^\[O\]P_^X\x1b])", re.S)
# Enter as reported by the kitty keyboard protocol, without modifiers.
KITTY_ENTER = re.compile(rb"\x1b\[13(?:;1?(?::1)?)?u\Z")
KITTY_ENTER_REPEAT = re.compile(rb"\x1b\[13;1?:[23]u\Z")  # auto-repeat and release
KITTY_ESC = re.compile(rb"\x1b\[27(?:;1?(?::1)?)?u\Z")
# Things the terminal sends by itself: focus, mouse, and replies to queries.
REPORT = re.compile(
    rb"\x1b(?:\[[IO]|\[<[\d;]*[Mm]|\[\d+;\d+R|\[\?[\d;]*[cuRn]|\[>[\d;]*c"
    rb"|\[\?[\d;]*\$y|\[\d+(?:;\d+)*t|\][^\x07\x1b]*(?:\x07|\x1b\\)|[P_].*)\Z", re.S)


class KeyParser:
    def __init__(self):
        self.pending = b""
        self.pasting = False

    def feed(self, data):
        """Return complete tokens as (kind, raw bytes); keep any partial one."""
        data, self.pending = self.pending + data, b""
        tokens = []
        while data:
            if self.pasting:
                end = data.find(PASTE_END)
                if end < 0:
                    keep = _partial_suffix(data, PASTE_END)
                    if len(data) > keep:
                        tokens.append((KEY, data[: len(data) - keep]))
                    self.pending = data[len(data) - keep:]
                    break
                end += len(PASTE_END)
                tokens.append((KEY, data[:end]))
                data, self.pasting = data[end:], False
            elif data[:1] == b"\r":
                tokens.append((ENTER, b"\r"))
                data = data[1:]
            elif data[:1] == b"\x1b":
                match = SEQUENCE.match(data)
                if not match:
                    self.pending = data
                    break
                raw, data = match.group(), data[match.end():]
                if raw == PASTE_START:
                    self.pasting = True
                    data = raw + data
                else:
                    tokens.append((_classify(raw), raw))
            else:
                end = re.search(rb"[\r\x1b]", data)
                end = end.start() if end else len(data)
                tokens.append((KEY, data[:end]))
                data = data[end:]
        return tokens

    def flush(self):
        """Nothing more arrived: a leftover lone ESC really was the Esc key."""
        raw, self.pending = self.pending, b""
        if not raw:
            return []
        return [(ESC if raw == b"\x1b" else KEY, raw)]


def _classify(raw):
    if KITTY_ENTER.match(raw):
        return ENTER
    if KITTY_ESC.match(raw):
        return ESC
    if REPORT.match(raw) or KITTY_ENTER_REPEAT.match(raw):
        return PASSIVE
    return KEY


def _partial_suffix(data, marker):
    """Length of the longest tail of data that could be the start of marker."""
    for size in range(min(len(marker) - 1, len(data)), 0, -1):
        if data.endswith(marker[:size]):
            return size
    return 0
