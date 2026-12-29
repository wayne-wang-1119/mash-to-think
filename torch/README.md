# Torch

A game made of your own chat. You're the AI, the user is the boss, and your real messages fall on you.

- **Burn the noise.** Hold the mouse to fire, or use the arrow keys and space.
- **Keep what matters.** The boss asks about things you said earlier. If you burned one, you lose a heart.
- **Then make it real.** At the end, Claude can truly forget what you burned: your message, its replies, and the files and
  command output it read for it. Everything else stays word for word, with no summary.

Type `/torch` and press **Play**. You need at least five messages in the chat. To skip the game, press **Pick by hand**, or
type `/torch idk` to pick every message with "idk" and `/torch burn` to forget them.

Pressing Play sends up to 16 of your messages to Claude Haiku, which writes the boss's questions and your roast.

## Install

```bash
claude plugin marketplace add wayne-wang-1119/mash-to-think#claude/blissful-mccarthy-4b3arq
```

```bash
claude plugin install torch@mash-to-think
```

Use a personal account. Team and Enterprise accounts run a safety plugin that was seen skipping Torch's burn step. If that
happens, Torch cancels the burn and nothing in your chat changes.

Good to know:

- You can't undo a burn. Your files are never touched.
- It clears Claude's working memory for this chat. It is not for erasing secrets: the saved log of the session, and
  anything already sent, still have them.
- If another message mentions the same thing, Claude still knows it from there.
- Claude always keeps your latest message, and nothing burns while it's working.
- Token counts are estimates. The next message after a burn re-reads the chat, so it costs a bit more once.

To test: `claude plugin test ./torch`.
