#!/bin/bash
# Installs mash for the Claude and Codex desktop apps on a Mac.
set -euo pipefail
repo="https://raw.githubusercontent.com/wayne-wang-1119/mash-to-think/main/mac"
[ "$(uname)" = Darwin ] || { echo "This one is for Macs."; exit 1; }

if [ ! -d /Applications/Hammerspoon.app ] && [ ! -d "$HOME/Applications/Hammerspoon.app" ]; then
  if command -v brew >/dev/null; then
    brew install --cask hammerspoon
  else
    echo "First install Hammerspoon (free) from https://www.hammerspoon.org, then run this again."
    exit 1
  fi
fi

mkdir -p "$HOME/.hammerspoon"
curl -fsSL "$repo/mash.lua" -o "$HOME/.hammerspoon/mash.lua.new"
mv "$HOME/.hammerspoon/mash.lua.new" "$HOME/.hammerspoon/mash.lua"
init="$HOME/.hammerspoon/init.lua"
touch "$init"
grep -q 'require("mash")' "$init" || printf '\nmash = require("mash").start()\n' >> "$init"

osascript -e 'quit app "Hammerspoon"' >/dev/null 2>&1 || true
sleep 1
open -a Hammerspoon
cat <<'DONE'

Installed. macOS will now ask for two permissions for Hammerspoon:
  Accessibility      so it can see Enter and use the effort menu
  Screen Recording   so it can hide the menu behind a still picture

Turn both on in System Settings > Privacy & Security, then run this again.
After that, look for "⏎+1" in the menu bar, open Claude, and mash Enter.
DONE
