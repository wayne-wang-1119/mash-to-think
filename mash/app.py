"""Runs the CLI in a pseudo-terminal and listens for a mashed Enter key.

    idle ── Enter ──> held ── no more taps ──> send
                       │
                    2nd tap
                       v
                    mashing ── settled ──> switching ──> send
                       │
                      Esc ──> back to the draft

From the second tap until the end, output from the app is held back so the
animation has the screen to itself. The model of the screen keeps up meanwhile.
"""
import errno
import fcntl
import os
import pty
import re
import select
import signal
import struct
import sys
import termios
import time
import tty

from . import keys
from .agents import ULTRATHINK, CannotSwitch, Ladder
from .arcade import ROWS, Arcade
from .screen import Terminal, split_complete

IDLE, HELD, MASHING, SWITCHING, ENDING = "idle", "held", "mashing", "switching", "ending"
FRAME = 1 / 40
AUTOREPEAT = 0.055   # Enter coming in faster than this is a held key, not a finger
ESC_WAIT = 0.03
SYNC = re.compile(rb"\x1b\[\?2026[hl]")


class Boost:
    """A level that is on loan for one message."""

    def __init__(self, level, baseline, ultrathink):
        self.level, self.baseline, self.ultrathink = level, baseline, ultrathink
        self.spent = False


class App:
    def __init__(self, agent_class, argv, options):
        self.options = options
        self.argv = argv
        self.size = _window_size()
        self.term = Terminal(self.size[1], self.size[0])
        self.agent = agent_class(self.term.screen, self.type, argv[0])
        self.keys = keys.KeyParser()
        self.keys_at = self.last_enter = 0.0
        self.to_child = b""
        self.partial = b""          # output that ends mid-sequence
        self.held_output = None     # list while the screen is frozen
        self.state = IDLE
        self.taps = 0
        self.deadline = None
        self.queue = []             # keys typed while we were busy
        self.ladder = self.arcade = None
        self.opened = False
        self.boost = None
        self.cursor_was_hidden = False
        self.script = self.wait = None
        self.stopped = None

    # -- the app underneath ----------------------------------------------

    def type(self, data):
        self.to_child += data

    def output(self, data):
        data, self.partial = split_complete(self.partial + data)
        self.term.feed(data)
        if self.held_output is None:
            _write(data)
        else:
            self.held_output.append(data)

    def freeze(self):
        """Hold the app's output back until `thaw`."""
        if self.held_output is None:
            self.held_output = []

    def raise_curtain(self):
        if not self.options.animate or self.agent.prompt_top() is None:
            return
        row, *label = self.agent.label()
        first = max(0, row + 1 - ROWS)
        self.arcade = Arcade(self.term.screen.snapshot(first, row + 1), first, label)
        self.cursor_was_hidden = self.term.screen.cursor.hidden
        _write(b"\x1b7\x1b[?25l")

    def thaw(self):
        if self.held_output is None:
            return
        out = b""
        if self.arcade:
            out = self.arcade.restore().encode() + b"\x1b8" + (b"" if self.cursor_was_hidden else b"\x1b[?25h")
        out += SYNC.sub(b"", b"".join(self.held_output))
        _write(b"\x1b[?2026h" + out + b"\x1b[?2026l")
        self.held_output = self.arcade = None

    # -- keys ------------------------------------------------------------

    def on_input(self, data, now):
        self.keys_at = now
        same_read = False
        for kind, raw in self.keys.feed(data):
            self.on_key(kind, raw, now, same_read)
            same_read = kind == keys.ENTER

    def on_key(self, kind, raw, now, same_read=False):
        if kind == keys.PASSIVE:
            return self.type(raw)
        if kind == keys.ENTER:
            held_down = not same_read and now - self.last_enter < AUTOREPEAT
            self.last_enter = now
            if held_down and self.state != IDLE:
                return None
        if self.state == IDLE:
            if kind == keys.ENTER and self.wants_enter():
                self.state, self.taps = HELD, 1
                self.deadline = now + self.options.hold
            else:
                self.type(raw)
        elif self.state == HELD:
            if kind == keys.ENTER:
                self.start_mash(now)
            else:
                self.submit()
                self.on_or_queue(kind, raw, now)
        elif self.state == MASHING:
            if kind == keys.ENTER:
                self.taps += 1
                self.deadline = now + self.options.settle
                self.replay_taps(now)
            elif kind == keys.ESC or raw == b"\x03":
                self.cancel()
            else:
                self.queue.append((kind, raw))
                self.deadline = now
        elif kind != keys.ENTER or self.queue:      # drop taps that came in late
            self.queue.append((kind, raw))
        return None

    def on_or_queue(self, kind, raw, now):
        if self.state == IDLE:
            self.on_key(kind, raw, now)
        else:
            self.queue.append((kind, raw))

    def wants_enter(self):
        """Only the prompt box is ours: not menus, dialogs or slash commands."""
        draft = self.agent.draft()
        return draft is not None and not draft.startswith("/")

    # -- one tap: send ---------------------------------------------------

    def submit(self):
        """Send the draft, first returning a borrowed level if there is one."""
        self.deadline = None
        boost, draft = self.boost, self.agent.draft()
        if not draft or not boost:
            self.type(b"\r")
            self.state = IDLE
        elif not boost.spent:                       # picked on an empty prompt
            boost.spent = True
            self.run(self.send_script(boost.ultrathink))
        elif self.agent.busy():                     # a follow-up joins the boosted turn
            self.type(b"\r")
            self.state = IDLE
        else:
            self.boost = None
            self.run(self.return_script(boost))

    def send_script(self, ultrathink):
        if ultrathink:
            yield from self.agent.add_ultrathink()
        self.type(b"\r")

    def return_script(self, boost):
        self.freeze()
        try:
            yield from self.agent.open()
            if self.agent.current == boost.level:
                yield from self.agent.commit(boost.baseline)
            else:                                   # changed by hand since: respect it
                yield from self.agent.abort()
        except CannotSwitch as problem:
            self.boost = boost
            raise CannotSwitch(f"couldn't go back to {boost.baseline}: {problem}")
        self.type(b"\r")

    # -- more taps: pick a level -----------------------------------------

    def start_mash(self, now):
        self.state, self.taps, self.opened = MASHING, 2, False
        self.ladder = None
        self.deadline = now + self.options.settle
        self.freeze()
        self.raise_curtain()
        self.script = self.open_script()
        self.wait = None
        self.advance(now)

    def open_script(self):
        yield from self.agent.open()
        self.opened = True
        agent, boost = self.agent, self.boost
        levels, baseline = list(agent.levels), agent.current
        if boost and agent.current == boost.level and boost.baseline in levels:
            baseline = boost.baseline
        if agent.top_extra and self.options.ultrathink:
            levels.append(agent.top_extra)
        self.ladder = Ladder(levels, baseline)
        self.baseline = baseline
        if self.arcade:
            self.arcade.begin(baseline)
        self.replayed = 1
        self.replay_taps(time.monotonic())
        if self.state == MASHING:
            self.deadline = time.monotonic() + self.options.settle

    def replay_taps(self, now):
        """Turn taps into steps, including any made before the levels were known."""
        while self.ladder and self.replayed < self.taps:
            self.replayed += 1
            sign = self.ladder.step()
            if self.arcade:
                self.arcade.fire(sign, self.ladder.level, now)

    def commit(self, now):
        self.deadline = None
        self.state = SWITCHING
        self.script, self.wait = self.commit_script(), None
        self.advance(now)

    def commit_script(self):
        level, agent = self.ladder.level, self.agent
        ultrathink = level == ULTRATHINK
        real = agent.levels[-1] if ultrathink else level
        yield from agent.commit(real)
        self.boost = None
        draft = agent.draft()
        if (real != self.baseline or ultrathink) and not self.options.sticky:
            self.boost = Boost(real, self.baseline, ultrathink)
            self.boost.spent = bool(draft)
        if draft:
            if ultrathink:
                yield from agent.add_ultrathink()
            self.type(b"\r")

    def cancel(self):
        self.deadline = None
        self.queue.clear()
        opening = self.script
        self.state = SWITCHING

        def script():
            if not self.opened and opening:
                yield from _rest(opening, self)
            self.ladder = None
            yield from self.agent.abort()
        self.script, self.wait = script(), None
        self.advance(time.monotonic())

    # -- scripts ---------------------------------------------------------

    def run(self, script):
        self.state, self.script, self.wait = SWITCHING, script, None
        self.advance(time.monotonic())

    def advance(self, now):
        """Resume the running script if what it's waiting for has happened."""
        while self.script:
            if self.wait:
                condition, until = self.wait
                result = bool(condition())
                if not result and now < until:
                    return
            else:
                result = None
            try:
                condition, timeout = self.script.send(result)
                self.wait = condition, now + timeout
            except StopIteration:
                self.script = self.wait = None
                if self.state == SWITCHING:
                    self.state = ENDING
            except CannotSwitch as problem:
                self.script = self.wait = None
                self.fail(str(problem), now)

    def fail(self, message, now):
        """Nothing is sent. Say why, and leave the draft where it is."""
        self.queue.clear()
        self.state, self.deadline = ENDING, now + 1.8
        if not self.arcade:
            self.freeze()
            self.raise_curtain()
        if self.arcade:
            self.arcade.deadline = None
            self.arcade.note = message
        else:
            _write(b"\a")
            self.deadline = now

    def tick(self, now):
        if self.keys.pending and now - self.keys_at >= ESC_WAIT:
            for kind, raw in self.keys.flush():
                self.on_key(kind, raw, now)
        self.advance(now)
        if self.state == HELD and now >= self.deadline:
            self.submit()
        if self.state == MASHING and self.opened and now >= self.deadline:
            self.commit(now)
        if self.state == ENDING:
            waiting = self.deadline is not None and now < self.deadline
            if not waiting and not (self.arcade and not self.arcade.finished(now)):
                self.deadline, self.state = None, IDLE
                self.thaw()
                queued, self.queue = self.queue, []
                for kind, raw in queued:
                    self.on_or_queue(kind, raw, now)
        if self.arcade:
            if self.state == MASHING:
                self.arcade.deadline, self.arcade.window = self.deadline, self.options.settle
            elif self.state == SWITCHING:
                self.arcade.deadline = None
            frame = self.arcade.frame(now)
            if frame:
                _write(b"\x1b[?2026h" + frame.encode() + b"\x1b[?2026l")

    def next_wake(self, now):
        times = [1.0]
        if self.arcade:
            times.append(FRAME)
        if self.deadline is not None and not (self.state == MASHING and not self.opened):
            times.append(self.deadline - now)
        if self.wait and self.script:
            times.append(self.wait[1] - now)
        if self.keys.pending:
            times.append(ESC_WAIT)
        return max(0.0, min(times))

    # -- main loop -------------------------------------------------------

    def main(self):
        fd_in = sys.stdin.fileno()
        saved = termios.tcgetattr(fd_in)
        wake_read, wake_write = os.pipe()
        for fd in (wake_read, wake_write):
            os.set_blocking(fd, False)
        signals = []
        for number in (signal.SIGWINCH, signal.SIGCHLD, signal.SIGTERM, signal.SIGHUP):
            signal.signal(number, lambda n, _frame: signals.append(n))
        signal.set_wakeup_fd(wake_write, warn_on_full_buffer=False)
        try:
            tty.setraw(fd_in)
            typed_ahead = self.find_cursor(fd_in)
            pid, master = pty.fork()
            if pid == 0:
                _start_child(self.argv, self.size)
            os.set_blocking(master, False)
            if typed_ahead:
                self.on_input(typed_ahead, time.monotonic())
            return self.loop(fd_in, master, wake_read, pid, signals, saved)
        finally:
            self.thaw()
            signal.set_wakeup_fd(-1)
            termios.tcsetattr(fd_in, termios.TCSADRAIN, saved)

    def find_cursor(self, fd_in):
        """Ask where the cursor is, so the model starts from the same row."""
        _write(b"\x1b[6n")
        reply, until = b"", time.monotonic() + 0.25
        while time.monotonic() < until:
            if select.select([fd_in], [], [], until - time.monotonic())[0]:
                reply += os.read(fd_in, 1024)
                match = re.search(rb"\x1b\[(\d+);(\d+)R", reply)
                if match:
                    self.term.screen.cursor.y = min(int(match[1]), self.size[0]) - 1
                    return reply[:match.start()] + reply[match.end():]
        return reply

    def loop(self, fd_in, master, wake_read, pid, signals, saved):
        while True:
            now = time.monotonic()
            writers = [master] if self.to_child else []
            try:
                ready, writable, _ = select.select([fd_in, master, wake_read], writers, [], self.next_wake(now))
            except InterruptedError:
                continue
            now = time.monotonic()
            if wake_read in ready:
                os.read(wake_read, 4096)
            while signals:
                number = signals.pop(0)
                if number == signal.SIGWINCH:
                    self.resize(master)
                elif number == signal.SIGCHLD:
                    self.check_child(pid, fd_in, saved, master)
                else:
                    os.kill(pid, number)
            if master in ready:
                try:
                    data = os.read(master, 65536)
                except BlockingIOError:
                    data = None
                except OSError as error:
                    if error.errno != errno.EIO:
                        raise
                    data = b""
                if data == b"":
                    break
                if data:
                    self.output(data)
            if fd_in in ready:
                data = os.read(fd_in, 65536)
                if not data:
                    os.kill(pid, signal.SIGHUP)
                else:
                    self.on_input(data, now)
            self.tick(now)
            if self.to_child:
                try:
                    self.to_child = self.to_child[os.write(master, self.to_child):]
                except BlockingIOError:
                    pass
                except OSError:
                    self.to_child = b""
        self.thaw()
        _write(self.partial)
        if self.stopped is None:
            self.stopped = os.waitpid(pid, 0)[1]
        return os.waitstatus_to_exitcode(self.stopped)

    def resize(self, master):
        self.thaw()
        self.size = _window_size()
        self.term.screen.resize(*self.size)
        fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack("HHHH", *self.size, 0, 0))

    def check_child(self, pid, fd_in, saved, master):
        """The app exited, or suspended itself with Ctrl+Z: do the same."""
        if self.stopped is not None:
            return
        done, status = os.waitpid(pid, os.WNOHANG | os.WUNTRACED)
        if not done:
            return
        if not os.WIFSTOPPED(status):
            self.stopped = status
            return
        while select.select([master], [], [], 0.05)[0]:  # its goodbye to the screen
            try:
                self.output(os.read(master, 65536))
            except OSError:
                break
        termios.tcsetattr(fd_in, termios.TCSADRAIN, saved)
        os.kill(os.getpid(), signal.SIGSTOP)
        tty.setraw(fd_in)
        self.resize(master)
        os.kill(pid, signal.SIGCONT)


def _rest(script, app):
    """Finish a script that is already waiting on a condition."""
    wait = app.wait
    while True:
        try:
            wait = script.send((yield wait[0], max(0.0, wait[1] - time.monotonic())))
            wait = wait[0], time.monotonic() + wait[1]
        except StopIteration:
            return


def _start_child(argv, size):
    """Run the app one level down, the way a shell would.

    Ctrl+Z only stops a process if someone in its session is there to resume
    it. That's this process: it stops when the app does, which tells us.
    """
    for number in (signal.SIGWINCH, signal.SIGCHLD, signal.SIGTERM, signal.SIGHUP):
        signal.signal(number, signal.SIG_DFL)
    signal.set_wakeup_fd(-1)
    fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", *size, 0, 0))
    signal.signal(signal.SIGTTOU, signal.SIG_IGN)
    pid = os.fork()
    if pid == 0:
        os.setpgid(0, 0)
        os.tcsetpgrp(0, os.getpid())
        signal.signal(signal.SIGTTOU, signal.SIG_DFL)
        try:
            os.execvp(argv[0], argv)
        except OSError as error:
            os.write(2, f"mash: can't run {argv[0]}: {error.strerror}\r\n".encode())
        os._exit(127)
    for number in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(number, lambda n, _frame: os.kill(pid, n))
    while True:
        status = os.waitpid(pid, os.WUNTRACED)[1]
        if not os.WIFSTOPPED(status):
            code = os.waitstatus_to_exitcode(status)
            os._exit(code if code >= 0 else 128 - code)
        os.kill(os.getpid(), signal.SIGSTOP)
        os.killpg(pid, signal.SIGCONT)


def _window_size():
    size = os.get_terminal_size(sys.stdout.fileno())
    return size.lines or 24, size.columns or 80


def _write(data):
    fd = sys.stdout.fileno()
    while data:
        data = data[os.write(fd, data):]
