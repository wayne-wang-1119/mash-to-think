// Turns a Claude Code session log into things that happen in the apartment.
// Only the kind of action, a program name or a bare file name is kept: never messages, arguments or file contents.
const base = p => String(p ?? '').split(/[\\/]/).pop().slice(0, 32)
const KIND = { Read: 'read', Grep: 'read', Glob: 'read', NotebookRead: 'read', Edit: 'edit', Write: 'edit', MultiEdit: 'edit', NotebookEdit: 'edit', Bash: 'run', PowerShell: 'run', Agent: 'guest', Task: 'guest', Workflow: 'guest' }

/** The program a command runs, without its arguments. */
export function program(command) {
  for (const part of String(command ?? '').split(/&&|\|\||[;\n|]/)) {
    const words = part.trim().split(/\s+/).filter(w => !/^\w+=/.test(w))
    const name = base(words[0])
    if (!name || !/^[\w.+-]+$/.test(name) || ['cd', 'export', 'set', 'source', 'mkdir', 'sleep', 'echo', 'for', 'do', 'if', 'then', 'while'].includes(name)) continue
    return ['git', 'npm', 'gh', 'cargo', 'go', 'claude'].includes(name) && /^[a-z-]+$/.test(words[1] ?? '') ? `${name} ${words[1]}` : name
  }
  return 'a command'
}

/** Feed it log lines in order; each call returns the events that line caused. */
export function reader() {
  const calls = new Map(), seen = new Set()
  return line => {
    let d
    try { d = JSON.parse(line) } catch { return [] }
    if (!d || d.isSidechain || (d.uuid && seen.has(d.uuid))) return []
    if (d.uuid) seen.add(d.uuid)
    const t = Date.parse(d.timestamp)
    if (!Number.isFinite(t)) return []
    if (d.type === 'system' && d.subtype === 'compact_boundary') return [{ t, k: 'forget' }]
    const c = d.message?.content, out = []
    if (d.type === 'assistant' && Array.isArray(c)) for (const b of c) {
      if (b.type === 'tool_use') {
        const k = KIND[b.name] ?? 'call', i = b.input ?? {}
        const label = k === 'run' ? program(i.command) : k === 'read' || k === 'edit' ? base(i.file_path ?? i.notebook_path) || 'the files' : k === 'guest' ? 'a subagent' : /^Web/.test(b.name) ? 'the internet' : base(b.name.replace(/^mcp__.*__/, '')).replace(/_/g, ' ')
        calls.set(b.id, { k, label }); out.push({ t, k, label })
      } else if (b.type === 'text' && b.text?.trim()) {
        out.push({ t, k: 'say', right: /absolutely right/i.test(b.text), done: /\b(done|fixed|finished|works|working now|all .{0,20}pass(ed|ing)?|verified)\b/i.test(b.text) })
      }
    }
    if (d.type === 'user' && !d.isMeta && !d.isCompactSummary) {
      if (Array.isArray(c)) for (const b of c) if (b.type === 'tool_result' && b.is_error) { const was = calls.get(b.tool_use_id); if (was) out.push({ t, k: 'fail', was: was.k, label: was.label }) }
      const text = typeof c === 'string' ? c : Array.isArray(c) && !c.some(b => b.type === 'tool_result') ? c.map(b => b.text ?? '').join(' ') : ''
      if (/^\[Request interrupted/.test(text)) out.push({ t, k: 'cut' })
      else if (text.trim() && (d.origin ? d.origin.kind === 'human' : !/^</.test(text))) out.push({ t, k: 'note' })
    }
    return out
  }
}
export const read = text => { const r = reader(); return text.split('\n').flatMap(r) }
