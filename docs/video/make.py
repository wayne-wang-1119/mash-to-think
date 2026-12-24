"""Renders the promo video. The terminal is drawn by mash's own animation code.

    uv run --with pillow --with numpy python docs/video/make.py OUT.mp4

Needs ffmpeg, and the Inter and JetBrains Mono fonts. PREVIEW=1 writes a contact sheet instead.
"""
import math
import multiprocessing
import os
import subprocess
import sys
import tempfile
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).parents[2]))
from mash.agents import Ladder  # noqa: E402
from mash.arcade import FAINT, GOLD, ICE, ROWS, Arcade, level_color, mix  # noqa: E402
from mash.screen import Terminal  # noqa: E402

SIZE, FPS, LENGTH = 1080, 30, 18.0
COLS, LINES, CW, CH = 44, 11, 22, 44
TX, TY = (SIZE - COLS * CW) // 2, 330
BG, PANEL, TEXT = (11, 11, 17), (19, 20, 29), (225, 226, 234)
CLAUDE = ["low", "medium", "high", "xhigh", "max", "ultrathink"]
SETTLE = 0.55

A = dict(text="why does this only fail on fridays?", typed=(0.3, 1.7), levels=CLAUDE,
         taps=[2.6, 2.82, 3.2, 3.6, 4.05], sent=4.8)
B = dict(text="fix the typo in the readme", typed=(7.3, 8.2), levels=CLAUDE, taps=[8.6], sent=9.0)
C = dict(text="refactor the billing code", typed=(10.0, 10.0), levels=CLAUDE[:-1],
         taps=[11.0, 11.22, 11.57, 11.92, 12.27, 12.62], sent=13.35)
END = 14.5
TAPS = A["taps"] + B["taps"] + C["taps"]


def steps(scene):
    """(time, sign, level) of every step the taps make: the first tap only sends."""
    ladder = Ladder(scene["levels"], "medium")
    return [(t, ladder.step(), ladder.level) for t in scene["taps"][1:]]


@lru_cache(None)
def font(size, kind="mono"):
    path = {"mono": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf",
            "bold": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf",
            "black": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-ExtraBold.ttf",
            "sans": "/usr/share/fonts/opentype/inter/Inter-Medium.otf",
            "symbol": "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"}[kind]
    return ImageFont.truetype(path, size)


def ease(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


def pop(age):
    """Scale of something that has just landed."""
    return 1 + 0.28 * math.exp(-age * 14) if age >= 0 else 0


# -- the terminal ------------------------------------------------------------

def terminal(t):
    """Cells of the terminal at time t."""
    codex = t >= C["typed"][0]
    scene = C if codex else B if t >= B["typed"][0] else A
    begin, done = scene["typed"]
    shown = len(scene["text"]) if t >= done else max(0, int(len(scene["text"]) * (t - begin) / (done - begin)))
    draft = "" if t >= scene["sent"] else scene["text"][:shown]
    dim, off, bold = "\x1b[2m", "\x1b[0m", "\x1b[1m"
    rule = dim + "─" * COLS + off
    spinner = "✶✻✽✻"[int(t * 6) % 4]

    log = []
    for old in ([C] if codex else [A, B]):
        if t >= old["sent"]:
            last = steps(old)[-1][2] if steps(old) else None
            log += [f"{'›' if codex else '❯'} {old['text']}"]
            if last == "ultrathink":
                log += ["  \x1b[1;38;2;200;160;255multrathink" + off]
            if old is A and t >= B["typed"][0]:
                log += [""]  # finished by the time the next one is typed
            else:
                log += ["", f"{dim}• Working…{off}" if codex else f"\x1b[38;2;217;119;87m{spinner} Thinking…{off}", ""]
    if codex:
        level = steps(C)[-1][2] if t >= C["sent"] else "medium"
        body = [f"{bold}>_ OpenAI Codex{off}", ""] + log
        body = body[-(LINES - 4):] + [""] * max(0, LINES - 4 - len(body))
        rows = body + [rule, f"› {draft}█" if draft else f"› {dim}Ask Codex to do anything{off}", rule,
                       f"  GPT-6.3 Astra {level} · ~/app"]
        label_row, label = LINES - 1, (16, 16 + len(level), False)
    else:
        level = "max" if A["sent"] <= t < B["sent"] else "medium"
        body = [f"{bold}Claude Code{off}", ""] + log
        body = body[-(LINES - 4):] + [""] * max(0, LINES - 4 - len(body))
        tag = f"{'◈' if level == 'max' else '◐'} {level} · /effort"
        rows = body + [f"{dim}{tag.rjust(COLS - 2)}{off}", rule, f"❯ {draft}█", rule]
        label_row, label = LINES - 4, (COLS - 2 - len(tag), COLS - 2, True)

    term = Terminal(COLS, LINES)
    term.feed("\r\n".join(rows).encode())
    cells = term.screen.snapshot(0, LINES)

    fired = [step for step in steps(scene) if step[0] <= t]
    if fired and t < scene["sent"]:
        first = max(0, label_row + 1 - ROWS)
        arcade = Arcade(cells[first:label_row + 1], first, label, seed=4)
        arcade.begin("medium")
        for at, sign, level in fired:
            arcade.fire(sign, level, at)
        if t < fired[-1][0] + SETTLE:
            arcade.deadline, arcade.window = fired[-1][0] + SETTLE, SETTLE
        cells[first:label_row + 1] = arcade.render(t)
    return cells


NAMED = {"default": TEXT, "brown": (220, 190, 80)}


def rgb(value, default):
    if not isinstance(value, str):
        return value
    if value in ("default",):
        return default
    return NAMED.get(value) or tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def draw_terminal(image, t, dx, dy):
    d = ImageDraw.Draw(image)
    x0, y0 = TX + dx, TY + dy
    d.rounded_rectangle([x0 - 26, y0 - 62, x0 + COLS * CW + 26, y0 + LINES * CH + 20], 26, PANEL, (52, 54, 72), 2)
    for i, color in enumerate(((255, 95, 87), (254, 188, 46), (40, 200, 64))):
        d.ellipse([x0 + i * 30, y0 - 42, x0 + i * 30 + 16, y0 - 26], color)
    title = "mash codex" if t >= C["typed"][0] else "mash claude"
    d.text((SIZE // 2 + dx, y0 - 34), title, font=font(22), fill=(130, 132, 150), anchor="mm")
    for y, row in enumerate(terminal(t)):
        for x, cell in enumerate(row):
            char, fg = cell[0], rgb(cell[1], TEXT)
            if len(cell) > 4 and cell.blink:  # dim
                fg = mix(fg, PANEL, 0.5)
            left, top = x0 + x * CW, y0 + y * CH
            behind = rgb(cell[2], None)
            if behind:
                d.rectangle([left, top, left + CW - 1, top + CH - 1], behind)
            if char == "▀":
                d.rectangle([left, top, left + CW - 1, top + CH // 2 - 1], fg)
            elif char == "▄":
                d.rectangle([left, top + CH // 2, left + CW - 1, top + CH - 1], fg)
            elif char == "█":
                if t % 1 < 0.6:
                    d.rectangle([left, top + 4, left + CW - 2, top + CH - 5], TEXT)
            elif char in "─━":
                thick = 5 if char == "━" else 2
                d.rectangle([left, top + CH // 2 - thick // 2, left + CW, top + CH // 2 + thick // 2], fg)
            elif char.strip():
                kind = "symbol" if char in "◐◈✶✻✽❯" else "bold" if cell[3] else "mono"
                d.text((left, top + CH // 2), char, font=font(35, kind), fill=fg, anchor="lm")


# -- everything around it ----------------------------------------------------

def current(t):
    """Level shown big above the terminal: (time, sign, level), or None."""
    for scene, until in ((A, 5.9), (C, 13.3)):
        for at, sign, level in reversed(steps(scene)):
            if at <= t < until and t >= scene["taps"][0]:
                return at, sign, level
    return None


def text_layer(image, text, y, size, color, scale=1.0, kind="black", rainbow=None):
    size = max(8, int(size * scale))
    face = font(size, kind)
    d = ImageDraw.Draw(image)
    if rainbow is None:
        d.text((SIZE // 2, y), text, font=face, fill=color, anchor="mm")
        return
    x = SIZE / 2 - face.getlength(text) / 2
    for i, char in enumerate(text):
        d.text((x, y), char, font=face, fill=level_color("ultrathink", rainbow, i), anchor="lm")
        x += face.getlength(char)


def captions(image, t):
    now = current(t)
    if now:
        at, sign, level = now
        size = 128 if level == "ultrathink" else 150
        text_layer(image, level.upper(), 130, size, level_color(level, t), pop(t - at),
                   rainbow=t if level == "ultrathink" else None)
        text_layer(image, "+1" if sign > 0 else "−1", 232, 50, GOLD if sign > 0 else ICE, pop(t - at))
        return
    for start, stop, big, small in (
            (0.0, 1.9, "hard question?", "give it more thinking"),
            (1.9, 2.82, "mash enter.", "that's the whole trick"),
            (5.9, 7.3, "sent.", "max thinking, just for that message"),
            (7.3, 10.0, "easy one?", "tap once. back to normal"),
            (10.0, 11.22, "codex too.", "overshoot? keep mashing"),
            (13.3, END, "comes back down.", "stop anywhere you like")):
        if start <= t < stop:
            text_layer(image, big, 135, 104, TEXT, 0.9 + 0.1 * ease((t - start) / 0.2))
            text_layer(image, small, 226, 42, (150, 152, 172), kind="sans")


def draw_key(image, t):
    ages = [t - at for at in TAPS if t >= at]
    age = ages[-1] if ages else 9
    down = max(0.0, 1 - age / 0.13) if age >= 0 else 0
    now = current(t)
    accent = level_color(now[2], t) if now else (150, 152, 172)
    d = ImageDraw.Draw(image)
    cx, top, w, h = SIZE // 2, 880 + round(18 * down), 330, 116
    if age < 0.35:
        grow = age / 0.35
        d.rounded_rectangle([cx - w / 2 - 50 * grow, 880 - 34 * grow, cx + w / 2 + 50 * grow, 1022 + 34 * grow],
                            30 + 20 * grow, outline=mix(accent, BG, grow), width=5)
    d.rounded_rectangle([cx - w / 2, 902, cx + w / 2, 902 + h + 6], 24, mix(accent, (0, 0, 0), 0.72))
    d.rounded_rectangle([cx - w / 2, top, cx + w / 2, top + h], 24, mix((44, 46, 62), accent, 0.12 + 0.5 * down),
                        mix((90, 92, 115), accent, 0.7), 3)
    y = top + h // 2
    d.text((cx - 22, y), "enter", font=font(48, "bold"), fill=TEXT, anchor="mm")
    x = cx + 92
    d.line([(x + 24, y - 18), (x + 24, y + 8), (x - 14, y + 8)], TEXT, 6)
    d.polygon([(x - 28, y + 8), (x - 10, y - 5), (x - 10, y + 21)], TEXT)


_grid = np.mgrid[0:60, 0:60] / 60


def background(t):
    now = current(t)
    color = level_color(now[2], t) if now else (70, 80, 150)
    power = 0.2 + (0.22 * math.exp(-(t - now[0]) * 4) if now else 0)
    if now and now[2] == "ultrathink":
        power += 0.14
    fall = np.exp(-(((_grid[1] - 0.5) / 0.42) ** 2 + ((_grid[0] - 0.2) / 0.36) ** 2)) * power
    pixels = np.array(BG) * (1 - fall[..., None]) + np.array(color) * fall[..., None]
    return Image.fromarray(pixels.astype("uint8")).resize((SIZE, SIZE), Image.BICUBIC)


def end_card(t):
    age = t - END
    image = background(t)
    small = 0.92 + 0.08 * ease(age / 0.3)
    text_layer(image, "mash-to-think", 330, 116, TEXT, small, rainbow=t)
    text_layer(image, "mash enter → think harder", 450, 52, TEXT, kind="sans")
    text_layer(image, "for Claude Code + Codex, in your terminal", 524, 40, (165, 167, 186), kind="sans")
    d = ImageDraw.Draw(image)
    if age > 0.5:
        d.rounded_rectangle([90, 640, 990, 760], 26, PANEL, (70, 72, 95), 3)
        text_layer(image, "github.com/wayne-wang-1119/mash-to-think", 700, 35, GOLD, kind="bold")
    if age > 0.8:
        text_layer(image, "free + open source", 836, 40, (165, 167, 186), kind="sans")
    return image


def frame(t):
    if t >= END:
        return end_card(t)
    image = background(t)
    captions(image, t)
    ages = [t - at for at in TAPS if 0 <= t - at < 0.25]
    dx = dy = 0
    if ages:
        force = 9 * (1 - ages[-1] / 0.25)
        dx, dy = round(force * math.sin(t * 95)), round(force * 0.7)
    draw_terminal(image, t, dx, dy)
    draw_key(image, t)
    return image


# -- sound -------------------------------------------------------------------

RATE = 44100


def sound(path):
    track = np.zeros(int(RATE * LENGTH))
    rng = np.random.default_rng(2)

    def add(at, wave_):
        start = int(at * RATE)
        wave_ = wave_[: len(track) - start]
        track[start:start + len(wave_)] += wave_

    def note(freq, length, volume, bend=0.0, square=True):
        s = np.arange(int(RATE * length)) / RATE
        phase = 2 * np.pi * (freq * s + bend * s * s / 2)
        tone = np.sign(np.sin(phase)) * 0.5 if square else np.sin(phase)
        return tone * volume * np.exp(-s * 5 / length) * np.minimum(1, s * 400)

    def clack(volume):
        s = np.arange(int(RATE * 0.06)) / RATE
        return volume * (rng.normal(size=len(s)) * np.exp(-s * 130) * 0.6 + np.sin(2 * np.pi * 150 * s) * np.exp(-s * 60))

    for scene in (A, B):
        begin, done = scene["typed"]
        for i in range(len(scene["text"])):
            add(begin + (done - begin) * (i + 1) / len(scene["text"]), clack(0.07))
    for at in TAPS:
        add(at, clack(0.7))
    scale = dict(zip(CLAUDE, (262, 330, 392, 494, 587, 784)))
    for scene in (A, C):
        for at, sign, level in steps(scene):
            add(at, note(scale[level], 0.2, 0.2))
            add(at + 0.05, note(scale[level] * 1.5, 0.45, 0.07, bend=sign * 900, square=False))
            s = np.arange(int(RATE * 0.2)) / RATE  # the shell landing
            add(at + 0.55, 0.16 * np.convolve(rng.normal(size=len(s)), np.ones(12) / 5, "same") * np.exp(-s * 22))
            if level == "ultrathink":
                for i, freq in enumerate((784, 988, 1175, 1568, 1976)):
                    add(at + 0.09 + i * 0.07, note(freq, 0.4, 0.13))
    for scene in (A, B, C):
        add(scene["sent"], note(500, 0.28, 0.22, bend=2600, square=False))
    for i, freq in enumerate((392, 494, 587, 784)):
        add(END + i * 0.09, note(freq, 1.2 if i == 3 else 0.5, 0.15))
    track = np.tanh(track * 1.3) * 0.85
    with wave.open(path, "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes((track * 32767).astype("<i2").tobytes())


def save(job):
    index, folder = job
    frame(index / FPS).save(f"{folder}/{index:04}.png", compress_level=1)


def main():
    out = sys.argv[1]
    if os.environ.get("PREVIEW"):
        times = [0.9, 2.3, 2.95, 3.5, 3.85, 4.4, 5.3, 6.5, 8.0, 9.5, 10.6, 11.75, 12.2, 12.9, 13.9, 16]
        sheet = Image.new("RGB", (4 * 480, 4 * 480))
        for i, t in enumerate(times):
            sheet.paste(frame(t).resize((476, 476), Image.LANCZOS), (i % 4 * 480, i // 4 * 480))
        sheet.save(out)
        return
    with tempfile.TemporaryDirectory() as folder:
        with multiprocessing.Pool() as pool:
            pool.map(save, [(i, folder) for i in range(int(LENGTH * FPS))], chunksize=8)
        sound(f"{folder}/sound.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{folder}/%04d.png",
                        "-i", f"{folder}/sound.wav", "-c:v", "libx264", "-crf", "17", "-preset", "slow",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
                        "-shortest", out], check=True)


if __name__ == "__main__":
    main()
