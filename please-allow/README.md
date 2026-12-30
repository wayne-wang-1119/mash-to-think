# Please Allow

Claude Code's permission prompts, as a border checkpoint. Claude walks up to your window with a form. You read it and stamp it.

This is not a skin on top of the prompt. **Allow** runs the command, **Deny** stops it.

- Deny Claude and Claude comes back in a fake mustache. Deny again and it is a doctor.
- Three Claudes in a trenchcoat means a subagent is asking.
- Approve four in a row without reading and an inspector slips in a fake form. Stamp that one and you get fined. The fake is
  connected to nothing.
- `/please-allow` tells you how your shift is going. `/please-allow off` brings the normal prompts back.

## Install

```bash
claude plugin marketplace add wayne-wang-1119/mash-to-think#claude/blissful-mccarthy-4b3arq
```

```bash
claude plugin install please-allow@mash-to-think
```

## What it will and won't do

- Claude Code still decides what needs asking. Only then does the form come to you, and only your stamp can allow it.
- The whole command or edit is always on the form. Hidden characters are spelled out. Anything over 60 lines goes to the normal
  prompt instead of being cut.
- "Look twice" marks a few well-known risky commands. No mark does not mean safe.
- The normal prompt takes over if you close the window, press **Normal prompt**, or leave a form for a minute. It is also where
  "always allow" lives.
- It stays out of auto mode, plan mode, and questions only you can answer.
- In a terminal it needs 144 columns. Narrower than that, you get the normal prompt.
- Team and Enterprise accounts run a safety plugin that may not let this one answer.

To test: `claude plugin test ./please-allow`.
