# Night Shift

A small game above the message box that plays itself while Claude works. You never click it. A coder fights off bugs,
flaky tests, memory leaks, merge conflicts and legacy code, and your real work keeps them alive.

| When this happens in your session | In the game |
| --- | --- |
| A file is edited | XP toward the next upgrade |
| Tests pass | The screen is cleared |
| Tests fail | Flaky tests attack |
| A task is finished | A random upgrade |
| You commit | Full health |
| A pull request is merged with `gh pr merge` | One more heart, for good |

Each night has a random first weapon, upgrades, enemies, mood and floor. When Claude stops, the game rests.

- `/night-shift` turns it off and on.
- The picture shows in the desktop app, VS Code and mobile. The terminal gets one line of text.
- It makes no network requests. It saves only your best wave, extra hearts and number of nights.
