"""How to read and change the thinking level in each CLI.

Each agent drives the app's own UI with keystrokes. The methods that do so are
generators: they yield `(condition, timeout)` and are resumed with True once
the condition holds, or False if it timed out.
"""
import json
import re
import subprocess

RULE = re.compile(r"[─━▔]{10}")
COMPACT = re.compile(r"\s*(?=.*[‹›])(?:‹ )?(low|medium|high|xhigh|max)(?: ›)?$")
ULTRATHINK = "ultrathink"


class CannotSwitch(Exception):
    """The app didn't respond the way we expect. The draft is left in place."""


class Ladder:
    """Walks the levels up to the top, back down to the bottom, and so on."""

    def __init__(self, levels, start):
        self.levels = list(levels)
        self.index = self.levels.index(start)
        self.direction = 1

    @property
    def level(self):
        return self.levels[self.index]

    def step(self):
        if not 0 <= self.index + self.direction < len(self.levels):
            self.direction = -self.direction
        if 0 <= self.index + self.direction < len(self.levels):
            self.index += self.direction
        return self.direction


class Agent:
    name = ""
    glyphs = ""

    def __init__(self, screen, send, program=None):
        self.screen, self.send, self.program = screen, send, program or self.name
        self.levels, self.current = [], None

    def prompt_top(self):
        """Row of the rule above the prompt box, or None if it isn't showing."""
        rows = self.screen.rows()
        for y in range(len(rows) - 1, 0, -1):
            if rows[y][:1] in self.glyphs and rows[y] and RULE.search(rows[y - 1]):
                if re.match(r".\s*\d+\. ", rows[y]):
                    return None  # a numbered menu, such as a permission request
                if any(RULE.search(row) for row in rows[y + 1:]):
                    return y - 1
                return None
        return None

    def draft(self):
        """Text in the prompt box: "" if empty, None if there is no prompt."""
        top = self.prompt_top()
        if top is None:
            return None
        text, bright, dim = [], 0, 0
        for y in range(top + 1, self.screen.lines):
            row = self.screen.row(y)
            if RULE.search(row):
                break
            text.append(row[1:] if y == top + 1 else row)
            for x in range(1, self.screen.columns):
                cell = self.screen.buffer[y][x]
                if cell.data.strip():
                    if cell.blink:
                        dim += 1
                    else:
                        bright += 1
        # Placeholder and suggestion text is dim (bar the letter under the cursor).
        return "" if dim and bright <= 1 else "\n".join(text).strip()

    def label(self):
        """Where the app shows its level: (row, start, end, right-aligned)."""
        raise NotImplementedError

    def busy(self):
        return any("to interrupt" in row for row in self.screen.rows())

    def open(self):
        """Find out the current level and the ones on offer."""
        raise NotImplementedError

    def commit(self, level):
        """Switch to `level` and put the draft back."""
        raise NotImplementedError

    def abort(self):
        """Undo `open` without changing anything."""
        return
        yield

    def add_ultrathink(self):
        """Claude Code looks for this word and asks for deeper reasoning."""
        self.send(b"\x05 " + ULTRATHINK.encode())
        if not (yield lambda: ULTRATHINK in (self.draft() or ""), 1.0):
            raise CannotSwitch("couldn't add ultrathink")


class Claude(Agent):
    """Uses the /effort slider, which can apply to this session only.

    The draft is stashed with Ctrl+S meanwhile. Claude Code brings it back by
    itself once a command has run.
    """

    name = "claude"
    glyphs = "❯"
    top_extra = ULTRATHINK
    stashed = False

    def label(self):
        # Claude Code shows "◐ medium · /effort" here for a while, then hides it.
        y, stop = max(0, self.prompt_top() - 1), self.screen.columns - 2
        match = re.search(r"\S+ (?:low|medium|high|xhigh|max) · /effort\b", self.screen.row(y))
        return y, match.start() if match else stop, stop, True

    def slider(self):
        """(column of each level, column of the pointer), or None."""
        rows = self.screen.rows()
        for y in range(len(rows) - 2, -1, -1):
            if "▲" in rows[y] and "──" in rows[y]:
                marks = {m.group(): (m.start() + m.end() - 1) / 2
                         for m in re.finditer(r"\b(?:low|medium|high|xhigh|max)\b", rows[y + 1])}
                return (marks, rows[y].index("▲")) if marks else None
        return None

    def slider_open(self):
        return any(row.strip() == "Effort" for row in self.screen.rows())

    def pointed(self):
        found = self.slider()
        if not found:  # narrow terminals get "‹ medium ›", or "low ›" at the end
            rows = self.screen.rows() if self.slider_open() else []
            compact = [m[1] for m in map(COMPACT.match, rows) if m]
            return compact[-1] if compact else None
        marks, pointer = found
        return min(marks, key=lambda level: abs(marks[level] - pointer))

    def open(self):
        if self.draft() is None:
            raise CannotSwitch("no prompt to work with")
        if any(re.search(r"\bstashed\b", row, re.I) for row in self.screen.rows()[self.prompt_top() - 2:]):
            raise CannotSwitch("you already have a stashed draft")
        self.stashed = bool(self.draft())
        if self.stashed:
            self.send(b"\x13")
            if not (yield lambda: self.draft() == "", 1.0):
                self.stashed = False
                raise CannotSwitch("couldn't stash the draft")
        self.send(b"/effort")
        if not (yield lambda: self.draft() == "/effort", 1.0):
            yield from self.abort()
            raise CannotSwitch("couldn't open /effort")
        self.send(b"\r")
        if not (yield lambda: self.pointed(), 2.0):
            yield from self.abort()
            raise CannotSwitch("/effort didn't open")
        self.current = self.pointed()
        self.levels = list(self.slider()[0]) if self.slider() else (yield from self.explore())

    def explore(self):
        """Walk the compact slider from end to end to see what's on it."""
        for key in (b"\x1b[D", b"\x1b[C"):
            seen = [self.pointed()]
            while True:
                self.send(key)
                if not (yield lambda: self.pointed() != seen[-1], 0.2) or self.pointed() in seen:
                    break
                seen.append(self.pointed())
        start, self.current = self.current, self.pointed()
        self.levels = seen
        yield from self.slide_to(start)
        return seen

    def slide_to(self, level):
        delta = self.levels.index(level) - self.levels.index(self.current)
        self.send((b"\x1b[C" if delta > 0 else b"\x1b[D") * abs(delta))
        if not (yield lambda: self.pointed() == level, 1.0):
            yield from self.abort()
            raise CannotSwitch(f"couldn't reach {level}")
        self.current = level

    def commit(self, level):
        if level == self.current:
            yield from self.abort()
            return
        yield from self.slide_to(level)
        self.send(b"s")  # "use this session only"
        yield lambda: self.asks_to_confirm() or self.draft() is not None, 1.5
        if self.asks_to_confirm():
            self.send(b"\r")
        yield from self.restore_draft()

    def asks_to_confirm(self):
        return any("Change effort level?" in row for row in self.screen.rows())

    def abort(self):
        if self.slider_open():
            self.send(b"\x1b")
            yield lambda: self.draft() is not None, 1.0
        elif self.draft():
            self.send(b"\x15")
            yield lambda: self.draft() == "", 1.0
        yield from self.restore_draft()

    def restore_draft(self):
        if not (yield lambda: self.draft() is not None, 1.5):
            raise CannotSwitch("lost sight of the prompt")
        if self.stashed and not (yield lambda: self.draft(), 0.4):
            self.send(b"\x13")
            if not (yield lambda: self.draft(), 1.0):
                raise CannotSwitch("your draft is stashed: press Ctrl+S")
        self.stashed = False


class Codex(Agent):
    """Uses Alt+. and Alt+, which step the level, and reads it off the footer."""

    name = "codex"
    models = None
    glyphs = "›"
    top_extra = None
    order = ["none", "minimal", "low", "medium", "high", "xhigh", "persistent", "max"]
    footer = re.compile(r"^\s*(\S.*?) (" + "|".join(order) + r"|ultra)(?= ·|\s*$| fast\b)")

    def status(self):
        """(model name, level) from the footer, or None."""
        top = self.prompt_top()
        if top is None:
            return None
        for y in range(top + 2, self.screen.lines):
            row = self.screen.row(y)
            match = self.footer.search(row)
            if match:
                return match.groups()
            if re.search(r"\bM *A *X\b", row):  # Codex's own fanfare for max
                return None, "max"
        return None

    def label(self):
        for y in range(self.prompt_top() + 2, self.screen.lines):
            match = self.footer.search(self.screen.row(y))
            if match:
                return y, match.start(2), match.end(2), False
        y, stop = max(0, self.prompt_top() - 1), self.screen.columns - 2
        return y, stop, stop, True

    def open(self):
        if not (yield lambda: self.status(), 0.5):
            raise CannotSwitch("can't see the level in Codex's footer")
        model, self.current = self.status()
        if self.current not in self.order:
            raise CannotSwitch(f"already at {self.current}")
        # "persistent" is a mode of working, not a notch of thinking, and the
        # keys stop short of "ultra".
        levels = set(self.supported(model)) - {"persistent"} | {self.current}
        self.levels = [level for level in self.order if level in levels]

    def supported(self, model):
        """The levels Codex itself lists for the model in use right now."""
        for entry in self.catalog():
            if model and _plain(model) in (_plain(entry.get("display_name")), _plain(entry.get("slug"))):
                return [level["effort"] for level in entry["supported_reasoning_levels"]]
        raise CannotSwitch(f"Codex lists no levels for {model or 'this model'}")

    def catalog(self):
        if self.models is None:
            try:
                run = subprocess.run([self.program, "debug", "models"], stdin=subprocess.DEVNULL,
                                     capture_output=True, timeout=5)
                self.models = json.loads(run.stdout)["models"]
            except (OSError, ValueError, KeyError, TypeError, subprocess.TimeoutExpired):
                raise CannotSwitch("`codex debug models` didn't work: try updating Codex")
        return self.models

    def commit(self, level):
        goal = self.order.index(level)
        for _ in self.order:
            at = self.order.index(self.current)
            if at == goal:
                return
            self.send(b"\x1b." if goal > at else b"\x1b,")
            moved = yield lambda: (self.status() or (0, self.current))[1] != self.current, 0.8
            if not moved:
                raise CannotSwitch(f"Codex won't go past {self.current}")
            self.current = self.status()[1]


def _plain(name):
    return re.sub(r"[^a-z0-9.]", "", (name or "").lower())


AGENTS = {"claude": Claude, "codex": Codex}
