# mash for the Mac apps (beta)

Mash Enter in the Claude or Codex desktop app to raise the thinking level for one message. It runs on
[Hammerspoon](https://www.hammerspoon.org).

- One Enter sends as usual. Each quick extra Enter moves one level, and the message sends when you stop.
- Enters that run on after it sends are ignored, and an empty box is never mashed.
- Esc cancels and leaves your draft alone.

To install, run `mac/install.sh` (it downloads `mash.lua` from `main`). To turn it off, click **⏎+1** in the menu bar.
To remove it, delete `~/.hammerspoon/mash.lua` and the `mash = …` line in `~/.hammerspoon/init.lua`.

To test: `pip install pytest lupa && pytest tests/test_mac.py`.
