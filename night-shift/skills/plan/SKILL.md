---
name: plan
description: Write the plan the Night Shift side-panel game follows when nobody clicks a card or door. Use when a new Night Shift run has no plan, or when the user asks to change how the hero plays.
---

Night Shift is a small roguelike that plays itself beside the chat while you work. The user can click each card and door.
When they don't, the hero follows your plan.

1. Read `.night-shift/run.md` in the project root: the hero, what they carry, the rooms ahead, and every weapon and relic.
2. Write `.night-shift/plan.md` with exactly these lines:

```
run: 3
cards: Hotfix, Chain reaction, Cold coffee, Loud keyboard, Backup
healthy: elite, treasure, fight, rest
hurt: rest, treasure, fight, elite
why: Lightning that sets off explosions
```

- `run` is the run number from `run.md`.
- `cards` is best first, 5 to 10 names. A weapon listed is also upgraded when offered. Choose cards that work together.
- `healthy` and `hurt` order the doors: `fight`, `elite`, `treasure`, `rest`. Hurt means half health or less.
- `why` is one short phrase, 46 characters at most.

Suit the build to the work in hand when it fits: careful work with many tests favours healing and Backup, a fast bug hunt
favours Hotfix. Take one read and one write, then return to the user's task. Don't mention the plan unless asked.
