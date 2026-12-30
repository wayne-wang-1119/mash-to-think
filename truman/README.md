# The Truman Terminal

Claude lives in a small apartment and believes he is a software engineer. You produce the show.

Everything he does comes from a real Claude Code session log. Reading a file sends him to the library, a command to the kitchen, and a command that fails sets the kitchen on fire.

## Play

In a project where you have used Claude Code (Node 18 or later, nothing to install):

    node /path/to/truman/truman.mjs            # writes episode.html from your latest session
    node /path/to/truman/truman.mjs --live     # follows the session you are in, at http://localhost:4747

You can also name a session file: `truman.mjs session.jsonl --out show.html`.

- Click the room he is in, or press `1`-`6`. Ratings fall fast when he is off camera.
- Prank him with `Q` `W` `E` `R` for viewers. Each prank raises his suspicion. `T` sends him to confession, which calms him down.
- When something really breaks, prank him then. He blames the bug.
- When his context is compacted he forgets he ever suspected you.
- At zero ratings you are cancelled. At full suspicion he finds the door.

"Watch the episode" plays a cut of the same session, with the real event behind each scene in the top corner.

## What it reads

The log stays on your computer. An episode file holds times, the kind of each action, and a program name, tool name or bare file name. It never holds messages, command arguments, folders or file contents. File names can still be telling, so look before you share one. Live mode only answers this computer.

The pranks change the show only. They send nothing to Claude Code.

## Changing it

`npm install && npm run build` rebuilds `page.html` from `src/`; `npm test` runs the tests. The VT323 font is by Peter Hull, under the SIL Open Font License.
