# mash-to-think

Adds a small **+1** just above the model picker in Claude Code. Each tap raises the thinking level for your next
message only: medium → high → xhigh → max → ultrathink, then back down. The level shows above the +1 while you
tap. After that message, Claude goes back to your normal level.

You can also type it: end a message with a space and some pluses (`fix this bug ++`) for one level each. The
pluses are removed before Claude sees the message.

It starts from the level your session is really using. It needs no setup and makes no network requests. It reads
your message only to find the pluses at the end, and keeps nothing after the session.
