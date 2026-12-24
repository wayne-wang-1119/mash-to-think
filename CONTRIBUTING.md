# Contributing

Nothing goes straight to `main`. Every change comes in through a pull request, and only the maintainers
approve and merge them. Anyone can open an issue or a pull request.

- **Found a bug or have an idea?** Open an issue.
- **Want to change something?** Fork, make a branch, open a pull request. For anything big, open an issue first.

## Run it locally

You need Claude Code 2.1.358 or later. From the repo folder:

```bash
claude --plugin-dir ./plugin
```

Before you open the pull request:

```bash
claude plugin validate ./plugin --profile directory
```

```bash
claude plugin test ./plugin
```

The same two checks run on every pull request.

## House rules

- **One message only.** A boost never outlives the message it was tapped for.
- **Stay small.** Nothing moves unless someone taps. No panels, no pop-ups.
- **Never fake a level.** What's shown is what's sent.
- **No network requests, and no saving what people type.**

## Where things are

| File | What it does |
| --- | --- |
| `plugin/hooks/register.tsx` | Counts the taps and sets the level on the request |
| `plugin/hooks/ladder.ts` | The levels, their order and colors |
| `plugin/hooks/chip.tsx` | The +1 and its animation |
| `plugin/tests/` | Tests |

Raise `version` in `plugin/.claude-plugin/plugin.json` when a change should reach people who already installed it.
