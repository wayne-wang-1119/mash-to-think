import type { Power } from './game'

const TESTS = /\b(pytest|jest|vitest|rspec|phpunit|playwright test|(cargo|go|deno|bun|dotnet|mvn|gradle|gradlew|mix|swift|make|plugin) test|(npm|yarn|pnpm)( run)? test|node (\S+ )*(--test|\S*\.test\.[cm]?[jt]s))\b/
const FAILED = /\b[1-9]\d* (tests? )?(failed|failing|failures?)\b|^\s*(FAIL|FAILED)\b|AssertionError|test result: FAILED/m
const MERGE = /\bgh pr merge\b|\/pulls\/\d+\/merge\b/

/** The name of the file a call edits, safe to draw and short enough to fit. */
export function fileOf(call: object): string | undefined {
  const e = call as { file_path?: unknown; notebook_path?: unknown }
  const name = String(e.file_path ?? e.notebook_path ?? '').split(/[\\/]/).at(-1)!.replace(/[^\w.\- ]/g, '')
  return name.length > 24 ? `${name.slice(0, 21)}...` : name || undefined
}
/** What a finished tool call is worth in the game, if anything. */
export function powerOf(call: object, ran: object): Power | null {
  const e = call as { tool: string; command?: unknown; status?: unknown; run_in_background?: unknown }
  const r = ran as { isError?: boolean; text?: string; result?: unknown }
  const isBad = r.isError === true
  if (e.tool === 'Edit' || e.tool === 'Write' || e.tool === 'NotebookEdit') return isBad ? null : 'edit'
  if (e.tool === 'TaskUpdate') return !isBad && e.status === 'completed' ? 'task' : null
  if (/merge_pull_request/.test(e.tool)) return isBad ? null : 'merge'
  if (e.tool !== 'Bash' || typeof e.command !== 'string' || e.run_in_background === true) return null

  // Words inside a quoted message or a heredoc are not commands.
  const said = e.command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\2\b/g, '').replace(/"[^"]*"|'[^']*'/g, '""')
  if (MERGE.test(said)) return isBad ? null : 'merge'
  if (TESTS.test(said)) {
    // A piped test run can fail and still exit cleanly, so its words are read too.
    const out = r.text ?? JSON.stringify(r.result ?? '').replace(/\\n/g, '\n')
    return isBad || FAILED.test(out) ? 'fail' : 'pass'
  }
  return /\bgit\b[^|;&\n]*\bcommit\b/.test(said) && !isBad ? 'commit' : null
}
