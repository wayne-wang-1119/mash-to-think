import type { SessionMessage } from 'claude-code'

export type Part = { text: string; rows: SessionMessage[] }
export type Pick = { fromEnd: number; text: string }

/** What the person typed in this row, or null when the row is a tool's, the app's or Claude's. */
export function typed(m: SessionMessage): string | null {
  if (m.role !== 'user' || m.toolResults?.length) return null
  const text = m.text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/<!--[\s\S]*?-->/g, '').trim()
  return !text || /^(<[a-z]|\[Request interrupted|This session is being continued)/.test(text) ? null : text
}
/** A slash command, a notice or an earlier summary: it starts something of its own that Torch never touches. */
const isOwn = (m: SessionMessage) => m.role === 'user' && !m.toolResults?.length && /^\s*(<command-|<local-command|<bash-|<task-notification|This session is being continued|\/[a-z][\w:-]*(\s|$))/i.test(m.text)
/** Splits a chat at each thing the person typed. Whatever belongs to none of them has no text and is always kept. */
export function split(rows: readonly SessionMessage[]) {
  const all: { text: string | null; rows: SessionMessage[] }[] = []
  for (const m of rows) {
    const own = isOwn(m), text = own ? null : typed(m)
    if (own || text !== null || !all.length) all.push({ text, rows: [m] })
    else all.at(-1)!.rows.push(m)
  }
  return { all, parts: all.filter((p): p is Part => p.text !== null) }
}
/** Roughly four characters to a token. */
export const tokensOf = (rows: readonly SessionMessage[]) => Math.ceil(rows.reduce((sum, m) =>
  sum + m.text.length + m.toolUses.reduce((n, t) => n + JSON.stringify(t.input ?? {}).length, 0) + (m.toolResults ?? []).reduce((n, r) => n + r.text.length, 0), 0) / 4)

/** The chat without the picked parts, or why it can't be done safely. */
export function without(rows: readonly SessionMessage[], picks: readonly Pick[]): { messages: SessionMessage[] } | { skip: string } {
  const { all, parts } = split(rows), gone = new Set<unknown>()
  for (const p of picks) {
    const at = parts.length - 1 - p.fromEnd
    // Counted from the end, and the words must match: the wrong message is never burned.
    if (parts[at]?.text !== p.text) return { skip: 'The chat changed. Nothing was burned. Pick again.' }
    gone.add(parts[at])
  }
  if (!gone.size) return { skip: 'Nothing was picked.' }
  if (gone.has(parts.at(-1))) return { skip: 'Claude keeps your latest message.' }
  const messages = all.flatMap(p => (gone.has(p) ? [] : p.rows))
  // A tool's call and its result only make sense together.
  const calls = new Set(messages.flatMap(m => m.toolUses.map(t => t.tool_use_id)))
  const results = messages.flatMap(m => (m.toolResults ?? []).map(r => r.tool_use_id))
  if (results.some(id => !calls.has(id))) return { skip: 'One of those is tied to a message you kept. Nothing was burned.' }
  return { messages }
}
