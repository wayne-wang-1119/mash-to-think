# mash-to-think

**Mash +1 to make Claude think harder, for just your next message.** A plugin for Claude Code.

![Tapping +1 above the model picker sends little +1s flying as the level climbs to ultrathink, then −1s as it comes back down](docs/demo.gif)

Each tap goes up a level: medium → high → xhigh → max → **ultrathink**. Keep tapping and it comes back down.
Send, and that one message gets the level you picked. The next one is back to normal.

## Get started

You need Claude Code 2.1.358 or later.

**Claude desktop app:** press **+** next to the message box, then **Plugins → Add marketplace**. Enter
`wayne-wang-1119/mash-to-think` and add **mash-to-think**.

**Terminal:**

```bash
claude plugin install mash-to-think --marketplace wayne-wang-1119/mash-to-think
```

**Cloud sessions:** add it at [claude.ai/customize/plugins](https://claude.ai/customize/plugins), then start a new
session.

## Use it

| | |
| --- | --- |
| **Tap** | Tap the small **+1** just above the model picker, once per level. In the terminal and VS Code it sits just above the message box. |
| **Type** | End your message with a space and some pluses: `fix this bug ++` goes up two. Claude never sees the pluses. |

It starts from the level your session is really using, so on high, one tap is xhigh.

## Is it really changing the level?

Yes, and you can check. Claude Code logs the level of every request it sends. After a few messages, run:

```bash
grep -ho '"effort":"[a-z]*"' "$(ls -t ~/.claude/projects/*/*.jsonl | head -1)" | uniq | tail -5
```

Boosted messages show the level you picked, and the rest show your normal one. Ultrathink shows as `max`, because
it is max plus the word "ultrathink" added to your message.

## Good to know

- Higher levels think longer and use more of your plan.
- Models without thinking levels ignore the boost. Some top out below max, and Claude Code then sends the highest
  they have.
- A message you send while Claude is still working on a boosted one keeps that boost, unless you tap again.
- It makes no network requests and saves nothing you type.

## Help out

Ideas and bugs go in [issues](https://github.com/wayne-wang-1119/mash-to-think/issues). Changes come in through pull
requests, which only the maintainers merge: see [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licensed.
