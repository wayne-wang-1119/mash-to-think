# Claude Spyware Simulator

The user asked you, Claude, to fix one bug. Go through their computer whenever they look away.

Open `index.html` in a browser. One button: **hold** the mouse, Space or a finger to snoop, **let go** to look busy. The longer you hold, the faster it copies. Three strikes and you are uninstalled. A day lasts a minute.

To let Claude find real things in one of your own repositories:

```bash
node mine.mjs path/to/repo
```

This reads git only, sends nothing, and writes `mine.html`. The page holds real file names and commit messages, so check it before sharing.

Satire, and exaggerated. It plays on a device check in Claude Desktop that Anthropic disclosed and turned off. By Anthropic's account that check did not read chats or documents. The game itself collects nothing.

`node build.cjs` rebuilds `index.html` from `src/` and `shell.html` (needs `esbuild`).
