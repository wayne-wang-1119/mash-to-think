# mash-to-think

Mash Enter to turn up the thinking level in Claude Code or Codex, for one message.

[![Mashing Enter: the level climbs from high to ultrathink, then goes back to normal for the next message](docs/mash.gif)](docs/mash-to-think.mp4)

[Watch it with sound](docs/mash-to-think.mp4)

- **One Enter** sends, as usual, after a quarter-second pause.
- **Each quick extra Enter** moves one level: medium → high → xhigh → max, then back down.
- **Stop tapping** and your message goes out at that level. The next message goes back to your normal one.
- **Esc** cancels and leaves your draft alone.

## Install

Needs Python 3.9+ and [uv](https://docs.astral.sh/uv/) on macOS, Linux or WSL, plus Claude Code or Codex.

```bash
uv tool install git+https://github.com/wayne-wang-1119/mash-to-think
```

`pipx install` with the same address works too. Or clone it:

```bash
git clone https://github.com/wayne-wang-1119/mash-to-think && cd mash-to-think && uv tool install .
```

Then put `mash` in front of what you normally run:

```bash
mash claude
```

```bash
mash codex
```

Here it is in a real Claude Code session:

![Recording of Claude Code: +1s and -1s arc out of the effort label as the level climbs](docs/demo.gif)

Arguments pass through (`mash claude --resume`). `mash --demo` plays the animation on its own.

mash works with the terminal versions only. It can't reach the desktop, web or IDE apps.

## Levels

They come from the app you're running, for the model you're on:

- **Claude Code**: read from the `/effort` slider. At the top, one more tap gives `ultrathink`: max effort,
  with the keyword added to your message.
- **Codex**: the model name is read from the footer and looked up in `codex debug models`. `ultra` is left out
  because Codex's level keys can't reach it, and `persistent` because it's a way of working, not a level.

## Good to know

- Tap on an empty prompt to pick a level first, then type.
- The level goes back when you send the *next* message, so the app shows the raised one until then. A follow-up
  sent while the agent is still working stays at the raised level.
- In Claude Code, each switch leaves a short `/effort` entry in the transcript. Your saved default isn't changed.
- Changing level can miss the prompt cache, which makes the next reply slower and costlier in a long
  conversation. A boost changes it twice: up, then back.
- If something looks off (say, you already have a stashed draft), mash sends nothing and says why.
- `CLAUDE_CODE_EFFORT_LEVEL` overrides the level in Claude Code, so unset it to use mash.

## Options

| Option | |
|---|---|
| `--sticky` | Keep the new level instead of going back |
| `--hold MS` | Wait for a second tap (default 250) |
| `--settle MS` | Wait after the last tap before sending (default 550) |
| `--no-ultrathink` | Stop at max |
| `--no-animation` | Switch without the show |

Options go before the agent's name: `mash --sticky claude`.

## How it works

mash runs the app in a pseudo-terminal and passes everything through. It keeps a model of the screen to know when
you're at the prompt, so menus and permission requests get Enter immediately. To switch levels it presses the app's
own keys: the `/effort` slider in Claude Code, Alt+. and Alt+, in Codex. It reads the screen after each step.

That makes it dependent on how those apps look. Tested with Claude Code 2.1.358 and Codex 0.180.0.

## Develop

```bash
uv run --with pytest --with pytest-xdist pytest -n 4
```
