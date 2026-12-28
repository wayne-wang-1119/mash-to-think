# Night Shift

A roguelike in the side panel that plays itself while Claude works. Your real work powers the run, and you make the big choices.

Each run is ten rooms on a branching map, with a boss in rooms 5 and 10. After each room the game offers three cards, then
the doors ahead: fight, elite, treasure or rest. Death ends the run and the next one starts with a new hero, map and cards.

**Who chooses:** click a card or a door. After 15 seconds without a click the hero follows the plan Claude wrote with the
`night-shift:plan` skill, in `.night-shift/plan.md`. You can edit that file too. With no plan, the hero guesses.

| When this happens in your session | In the game |
| --- | --- |
| A file is edited | +4% damage for this run |
| Tests pass | The room is swept, bosses lose 30%, +2 health |
| Tests fail | Flaky tests appear |
| A task is finished | An extra card after this room |
| You commit | A save point: come back once with full health |
| A pull request is merged with `gh pr merge` | +1 health in every run, up to 4 |

Three things last between runs: health from merged pull requests, heroes unlocked by edits, passing tests and commits,
and a harder tier after each win.

- Install: `/plugin install night-shift --marketplace wayne-wang-1119/mash-to-think`
- `/night-shift` hides or shows the panel. Closing the panel hides it too.
- The picture shows in the desktop app, VS Code and mobile. The terminal gets text only.
- It makes no network requests. It saves the current run, your lifetime counts and whether it is hidden.
- It keeps `run.md` and `plan.md` in `.night-shift/` in your project, a folder it hides from git.
- Once a run, it adds a short note to one of your prompts asking Claude to write a plan.
