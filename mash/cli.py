"""Command line: mash [options] claude|codex [arguments for it]."""
import argparse
import os
import random
import shutil
import sys
import time

from .agents import AGENTS, ULTRATHINK, Ladder


def main():
    parser = argparse.ArgumentParser(
        prog="mash",
        description="Run Claude Code or Codex. Enter sends. Mash Enter to raise the thinking level for that message.",
        epilog="Anything after the agent's name is passed to it: mash claude --resume")
    parser.add_argument("--hold", type=int, default=250, metavar="MS",
                        help="how long to wait for a second tap before sending (default 250)")
    parser.add_argument("--settle", type=int, default=550, metavar="MS",
                        help="how long after the last tap to send (default 550)")
    parser.add_argument("--sticky", action="store_true", help="keep the new level instead of going back")
    parser.add_argument("--no-ultrathink", dest="ultrathink", action="store_false",
                        help="leave out the ultrathink step above max (Claude)")
    parser.add_argument("--no-animation", dest="animate", action="store_false", help="switch without the show")
    parser.add_argument("--demo", action="store_true", help="play the animation and exit")
    parser.add_argument("agent", nargs="?", choices=sorted(AGENTS))
    parser.add_argument("args", nargs=argparse.REMAINDER)
    options = parser.parse_args()
    options.hold /= 1000
    options.settle /= 1000
    if options.demo:
        return demo()
    if not options.agent:
        parser.error("say which one to run: mash claude, or mash codex")
    if os.name != "posix":
        parser.error("mash needs macOS, Linux or WSL")
    if not shutil.which(options.agent):
        parser.error(f"{options.agent} isn't installed or isn't on your PATH")
    if os.environ.get("CLAUDE_CODE_DISABLE_ULTRATHINK", "") not in ("", "0", "false"):
        options.ultrathink = False
    argv = [options.agent, *options.args]
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        os.execvp(argv[0], argv)  # scripted use: nothing to add
    from .app import App
    return App(AGENTS[options.agent], argv, options).main()


def demo():
    """A pretend prompt, so the animation can be seen without an agent."""
    from .arcade import ROWS, Arcade
    from .screen import Terminal
    size = shutil.get_terminal_size()
    if size.columns < 30 or size.lines < ROWS + 4:
        print("The demo needs a slightly bigger terminal.")
        return 1
    rule = "─" * size.columns
    lines = [""] * (ROWS - 1) + ["◐ medium · /effort".rjust(size.columns - 2), rule, "❯ fix the flaky test", rule]
    print("\n".join(lines))
    stage = Terminal(size.columns, len(lines))
    stage.feed("\r\n".join(lines).encode())
    top = size.lines - 1 - len(lines)
    label = (size.columns - 20, size.columns - 2, True)
    arcade = Arcade(stage.screen.snapshot(0, ROWS), top, label)
    ladder = Ladder(["low", "medium", "high", "xhigh", "max", ULTRATHINK], "medium")
    arcade.begin("medium")
    start, at, taps = time.monotonic(), 0.5, []
    for _ in range(9):
        taps.append(start + at)
        at += random.uniform(0.17, 0.3)
    sys.stdout.write("\x1b[?25l")
    try:
        while time.monotonic() < start + at + 1:
            now = time.monotonic()
            while taps and now >= taps[0]:
                taps.pop(0)
                arcade.fire(ladder.step(), ladder.level, now)
                arcade.deadline, arcade.window = now + 0.55, 0.55
            sys.stdout.write("\x1b[?2026h" + arcade.frame(now) + "\x1b[?2026l")
            sys.stdout.flush()
            time.sleep(1 / 40)
    except KeyboardInterrupt:
        pass
    sys.stdout.write(arcade.restore() + f"\x1b[?25h\x1b[{size.lines};1H")
    return 0
