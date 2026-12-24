#!/usr/bin/env python3
"""Just enough of Claude Code's prompt to test against. Logs what it's sent."""
import os
import re
import sys
import tty

LEVELS = os.environ.get("FAKE_LEVELS", "low medium high xhigh max").split()
level = LEVELS.index("medium")
draft, stash, slider, menu, pointer = "", "", False, False, level


def draw():
    cols = os.get_terminal_size().columns
    out = ["\x1b[H\x1b[2J", "hello from the transcript 日本語\r\n\r\n\r\n\r\n\r\n\r\n\r\n"]
    if slider:
        marks = "     ".join(LEVELS)
        middle = marks.index(LEVELS[pointer]) + len(LEVELS[pointer]) // 2
        line = "".join("▲" if i == middle else "─" for i in range(len(marks)))
        out.append(f"  Effort\r\n\r\n  {line}\r\n  {marks}\r\n")
    elif menu:
        out.append("─" * cols + "\r\n❯ 1. Yes\r\n  2. No\r\n" + "─" * cols)
    else:
        label = f"◐ {LEVELS[level]} · /effort" + (" · draft stashed" if stash else "")
        out.append(label.rjust(cols - 2) + "\r\n" + "─" * cols + f"\r\n❯ {draft}\r\n" + "─" * cols)
    os.write(1, "".join(out).encode())


def log(text):
    with open(os.environ["FAKE_LOG"], "a", encoding="utf-8") as file:
        file.write(text + "\n")


tty.setraw(0)
while True:
    draw()
    for key in re.findall(r"\x1b\[[CD]|\x1b|[\x00-\x1f]|[^\x00-\x1f]+", os.read(0, 4096).decode()):
        if slider:
            if key in ("\x1b[C", "\x1b[D"):
                pointer = max(0, min(len(LEVELS) - 1, pointer + (1 if key == "\x1b[C" else -1)))
            elif key in ("s", "\x1b"):
                level, slider = pointer if key == "s" else level, False
                draft, stash = stash, ""
            elif key == "\r":
                log("SAVED AS DEFAULT")
        elif menu:
            if key == "\r":
                menu = False
                log("menu answered")
        elif key == "\x03":
            sys.exit(7)
        elif key == "\x13":
            draft, stash = ("", draft) if draft else (stash, "")
        elif key == "\x15":
            draft = ""
        elif key == "\r":
            if draft == "/effort":
                draft, slider, pointer = "", True, level
            elif draft == "/menu":
                draft, menu = "", True
            elif draft:
                log(f"{LEVELS[level]}: {draft}")
                draft = ""
        elif key >= " ":
            draft += key
