"""The animation: small +1s and -1s lobbed out of the app's own effort label.

Everything is drawn over a snapshot of a few rows of the app's screen, and
only the cells in use are touched.
"""
import colorsys
import math
import os
import random

from .screen import BG, FG

GOLD, ICE, FAINT, WHITE = (255, 205, 40), (110, 205, 255), (125, 125, 150), (255, 255, 255)
COLORS = {
    "none": (150, 150, 165), "minimal": (150, 150, 165), "low": (120, 200, 150),
    "medium": (80, 210, 120), "high": (250, 215, 70), "xhigh": (255, 150, 50),
    "persistent": (190, 140, 255), "max": (255, 75, 75),
}
FLIGHT, BLAST = 0.55, 0.22   # seconds in the air, and exploding
FLASH = 0.18                 # seconds the label flashes on a change
ROWS = 7                     # height of the strip, label included
FUSE = 5                     # cells in the countdown


def mix(a, b, amount):
    return tuple(round(p + (q - p) * max(0.0, min(1.0, amount))) for p, q in zip(a, b))


def level_color(level, now, x=0):
    if level == "ultrathink":
        return tuple(round(255 * c) for c in colorsys.hsv_to_rgb((now * 0.7 + x * 0.08) % 1, 0.65, 1))
    return COLORS.get(level, GOLD)


class Shell:
    """Flies like a mortar round: a steady run sideways with a lob on top."""

    def __init__(self, sign, start, x, y, reach, peak, rng):
        self.sign, self.start, self.x, self.y = sign, start, x, y
        self.reach, self.peak = reach, peak
        self.color = GOLD if sign > 0 else ICE
        self.sparks = [(rng.uniform(0, math.tau), rng.uniform(1.5, 4)) for _ in range(6)]

    @property
    def end(self):
        return self.start + FLIGHT + BLAST

    def at(self, t):
        """Position in half-row units, t from 0 to 1."""
        return self.x + self.sign * self.reach * t, self.y - 4 * self.peak * t * (1 - t)


class Arcade:
    """One burst of mashing.

    `label` is (start column, end column, True if right-aligned) of the effort
    label, on the last row of `cells`.
    """

    def __init__(self, cells, top, label, seed=None):
        self.cells, self.top = cells, top
        self.rows, self.cols = len(cells), len(cells[0])
        self.start, self.stop, self.right_aligned = label
        self.rng = random.Random(seed)
        self.baseline = self.level = None
        self.sign, self.turned = 1, -9.0
        self.shells, self.deadline, self.window = [], None, 1.0
        self.note, self.last_rows = "", {}

    def begin(self, baseline):
        self.baseline = self.level = baseline

    def fire(self, sign, level, now):
        self.level, self.sign, self.turned = level, sign, now
        text = self.label(now)
        first = self.stop - len(text) if self.right_aligned else self.start
        x = first + next((i for i, cell in enumerate(text) if cell[3]), 0) + len(level) / 2
        room = (self.cols - 2 - x) if sign > 0 else x - 1
        reach = max(3, min(room, self.rng.uniform(9, 14)))
        peak = min(self.rows * 2 - 5, self.rng.uniform(7.5, 9.5))
        self.shells.append(Shell(sign, now, x, self.rows * 2 - 3, reach, peak, self.rng))

    def finished(self, now):
        return all(now >= shell.end for shell in self.shells)

    # -- drawing ---------------------------------------------------------

    def label(self, now):
        """Cells of "medium → xhigh ━━━"; the current level is the bold part."""
        def cells(text, fg, bold=False):
            return [(char, fg, "default", bold) for char in text]

        if self.note:
            return cells(self.note, WHITE)
        if not self.level:
            return []
        flash = 1 - (now - self.turned) / FLASH
        out = cells(f"{self.baseline} → ", FAINT) if self.level != self.baseline else []
        out += [(char, mix(level_color(self.level, now, i), WHITE, flash), "default", True)
                for i, char in enumerate(self.level)]
        fuse = 0
        if self.deadline is not None:
            fuse = math.ceil(FUSE * max(0.0, min(1.0, (self.deadline - now) / self.window)))
        return out + cells(" " + "━" * fuse + " " * (FUSE - fuse), level_color(self.level, now))

    def render(self, now):
        grid = [list(row) for row in self.cells]
        self._draw_label(grid[-1], self.label(now))
        pixels, texts = {}, []
        for shell in self.shells:
            self._draw_shell(pixels, texts, shell, now)
        for col, row in {(x, y // 2) for x, y in pixels}:
            if 0 <= row < self.rows and 0 <= col < self.cols:
                upper, lower = pixels.get((col, row * 2)), pixels.get((col, row * 2 + 1))
                behind = grid[row][col][2]
                grid[row][col] = (("▀", upper, lower or behind, False) if upper
                                  else ("▄", lower, behind, False))
        for col, row, text, color in texts:
            for i, char in enumerate(text):
                if 0 <= row < self.rows and 0 <= col + i < self.cols:
                    grid[row][col + i] = (char, color, "default", True)
        return grid

    def _draw_label(self, row, label):
        if not label:
            return
        if self.right_aligned:
            first = max(0, self.stop - len(label))
            for col in range(min(first - 1, self.start), self.stop):
                if col >= 0:
                    row[col] = (" ", "default", "default", False)
            row[first:self.stop] = label[-(self.stop - first):]
        else:  # part of a longer line: make room, and let the rest slide along
            row[self.start:] = (label + row[self.stop:])[:self.cols - self.start]
            row += [(" ", "default", "default", False)] * (self.cols - len(row))

    def _draw_shell(self, pixels, texts, shell, now):
        t = (now - shell.start) / FLIGHT
        if t < 0:
            return
        for i in range(7):  # smoke
            age = 0.06 + i * 0.05
            if 0 < t - age < 1:
                x, y = shell.at(t - age)
                shade = mix(mix(shell.color, (235, 235, 235), 0.25), (60, 60, 70), age / 0.38)
                pixels.setdefault((round(x), round(y)), shade)
        if t < 1:
            x, y = shell.at(t)
            texts.append((round(x) - (0 if shell.sign > 0 else 1), round(y) // 2,
                          "+1" if shell.sign > 0 else "-1", mix(WHITE, shell.color, t * 5)))
            return
        burst = (now - shell.start - FLIGHT) / BLAST
        if burst < 1:
            x0, y0 = shell.at(1)
            for angle, speed in shell.sparks:
                x = x0 + math.cos(angle) * speed * burst
                y = y0 + math.sin(angle) * speed * burst * 0.8 - 1
                pixels[round(x), round(y)] = mix(WHITE, shell.color, burst * 2)

    # -- output ----------------------------------------------------------

    def frame(self, now):
        return self._paint(self.render(now))

    def restore(self):
        return self._paint(self.cells)

    def _paint(self, grid):
        """Escape codes for the stretch of each row that changed."""
        out = []
        for y, row in enumerate(grid):
            before = self.last_rows.get(y, self.cells[y])
            changed = [x for x in range(self.cols) if row[x] != before[x]]
            if not changed:
                continue
            self.last_rows[y] = row
            first, last = changed[0], changed[-1]
            # Never start or stop halfway through a wide character.
            while first and self.cells[y][first][0] == "":
                first -= 1
            while last + 1 < self.cols and self.cells[y][last + 1][0] == "":
                last += 1
            out.append(f"\x1b[{self.top + y + 1};{first + 1}H")
            style, under = None, self.cells[y]
            for x in range(first, last + 1):
                cell, char = row[x], row[x][0]
                if char == "":  # right half of a wide character
                    if row[x - 1] is under[x - 1]:
                        continue
                    char = " "
                elif cell is under[x] and x + 1 < self.cols and under[x + 1][0] == "" \
                        and row[x + 1] is not under[x + 1]:
                    char = " "  # its other half is covered
                wanted = sgr(cell)
                if wanted != style:
                    out.append(wanted)
                    style = wanted
                out.append(char)
        return "".join(out) + "\x1b[0m" if out else ""


TRUECOLOR = os.environ.get("COLORTERM", "").lower() in ("truecolor", "24bit")


def _color(value, names, lead):
    if isinstance(value, str):
        if value in names:
            return names[value]
        value = tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))
    if TRUECOLOR:
        return "%s;2;%d;%d;%d" % (lead, *value)
    if max(value) - min(value) < 12:
        return f"{lead};5;{232 + min(23, max(0, round((value[0] - 8) / 10)))}"
    r, g, b = (0 if v < 48 else 1 if v < 115 else (v - 35) // 40 for v in value)
    return f"{lead};5;{16 + 36 * r + 6 * g + b}"


def sgr(cell):
    codes = ["0", _color(cell[1], FG, "38"), _color(cell[2], BG, "48")]
    if cell[3]:
        codes.append("1")
    if len(cell) > 4:  # a pyte cell, with the rest of its attributes
        codes += [code for on, code in ((cell.italics, "3"), (cell.underscore, "4"), (cell.blink, "2"),
                                        (cell.reverse, "7"), (cell.strikethrough, "9")) if on]
    return "\x1b[" + ";".join(codes) + "m"
