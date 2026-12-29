# Torch

A flamethrower for your chat. Tap a message in the side panel, watch it burn, and Claude really forgets it.

- **Tap** a message to set it on fire. Tap again to save it.
- **Make Claude forget** removes what's on fire from Claude's memory: your message, Claude's replies, and the files and
  command output it read for it. Everything else stays word for word, with no summary.
- `/torch` opens the panel. `/torch idk` picks every message with "idk". `/torch burn` forgets what's picked.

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

It makes no network requests. To test: `claude plugin test ./torch`.
