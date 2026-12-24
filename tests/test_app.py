"""Runs mash for real, in a pseudo-terminal, around a fake Claude Code."""
import os
import pty
import select
import shutil
import sys
import time
from pathlib import Path

import pytest

HERE = Path(__file__).parent
ENTER = b"\r"


class Session:
    def __init__(self, tmp_path, *options, **env):
        (tmp_path / "bin").mkdir()
        fake = tmp_path / "bin" / "claude"
        fake.write_text(f"#!{sys.executable}\n" + (HERE / "fake_claude.py").read_text())
        fake.chmod(0o755)
        self.log = tmp_path / "log"
        self.log.touch()
        self.output = b""
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            os.environ.update(PATH=f"{fake.parent}:{os.environ['PATH']}", FAKE_LOG=str(self.log),
                              PYTHONPATH=str(HERE.parent), COLUMNS="", LINES="", **env)
            import fcntl
            import struct
            import termios
            fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 80, 0, 0))
            os.execv(sys.executable, [sys.executable, "-m", "mash", *options, "claude"])
        self.wait(lambda: "❯".encode() in self.output)

    def pump(self, seconds):
        until = time.monotonic() + seconds
        while time.monotonic() < until:
            if select.select([self.fd], [], [], 0.01)[0]:
                try:
                    data = os.read(self.fd, 65536)
                except OSError:
                    return
                if b"\x1b[6n" in data:
                    os.write(self.fd, b"\x1b[1;1R")
                self.output += data

    def wait(self, condition, seconds=5):
        until = time.monotonic() + seconds
        while not condition():
            assert time.monotonic() < until, self.output[-2000:].decode(errors="replace")
            self.pump(0.02)

    def type(self, text):
        os.write(self.fd, text.encode())
        self.pump(0.1)

    def tap(self, count):
        for _ in range(count):
            os.write(self.fd, ENTER)
            self.pump(0.09)

    def sent(self, count):
        self.wait(lambda: len(self.log.read_text().splitlines()) >= count)
        self.pump(1.0)
        return self.log.read_text().splitlines()


@pytest.fixture
def session(tmp_path):
    made = []

    def make(*options, **env):
        made.append(Session(tmp_path, *options, **env))
        return made[-1]
    yield make
    for each in made:
        try:
            os.kill(each.pid, 9)
            os.waitpid(each.pid, 0)
        except (ProcessLookupError, ChildProcessError):
            pass


def test_one_tap_just_sends(session):
    s = session()
    s.type("hi")
    s.tap(1)
    assert s.sent(1) == ["medium: hi"]


def test_boost_lasts_for_one_message(session):
    s = session()
    s.type("hard")
    s.tap(3)
    assert s.sent(1) == ["xhigh: hard"]
    s.type("easy")
    s.tap(1)
    assert s.sent(2) == ["xhigh: hard", "medium: easy"]


def test_sticky_stays(session):
    s = session("--sticky")
    s.type("one")
    s.tap(2)
    s.sent(1)
    s.type("two")
    s.tap(1)
    assert s.sent(2) == ["high: one", "high: two"]


def test_ultrathink_is_above_max(session):
    s = session()
    s.type("wow")
    s.tap(5)
    assert s.sent(1) == ["max: wow ultrathink"]


def test_levels_come_from_the_app(session):
    s = session("--no-ultrathink", FAKE_LEVELS="low medium high")
    s.type("x")
    s.tap(3)  # up to high, then back down
    assert s.sent(1) == ["medium: x"]


def test_escape_puts_the_draft_back(session):
    s = session()
    s.type("wait")
    s.tap(3)
    s.type("\x1b")
    s.pump(1.2)
    assert s.log.read_text() == ""
    s.type(" what")
    s.tap(1)
    assert s.sent(1) == ["medium: wait what"]


def test_picking_first_and_typing_after(session):
    s = session()
    s.tap(2)
    s.pump(1.8)
    s.type("a")
    s.tap(1)
    s.sent(1)
    s.type("b")
    s.tap(1)
    assert s.sent(2) == ["high: a", "medium: b"]


def test_an_existing_stash_is_left_alone(session):
    s = session()
    s.type("precious\x13")
    s.type("new")
    s.tap(4)
    s.pump(2.2)
    assert s.log.read_text() == ""
    assert "already have a stashed draft" in s.output.decode(errors="replace")


def test_menus_get_enter_at_once(session):
    s = session("--hold", "2000")
    s.type("/menu")
    s.tap(1)
    s.pump(0.2)
    s.tap(1)
    s.wait(lambda: s.log.read_text() == "menu answered\n", 0.5)


def test_exit_code_is_passed_on(session):
    s = session()
    s.type("\x03")
    assert os.waitstatus_to_exitcode(os.waitpid(s.pid, 0)[1]) == 7


def test_missing_agent(tmp_path):
    import subprocess
    run = subprocess.run([sys.executable, "-m", "mash", "codex"], cwd=HERE.parent, capture_output=True,
                         text=True, env={"PATH": str(tmp_path)})
    assert run.returncode == 2 and "isn't installed" in run.stderr
    assert shutil.which("codex", path=str(tmp_path)) is None
