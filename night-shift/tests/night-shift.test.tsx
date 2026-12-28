import { expect, mock, test } from 'claude-code/testing'

import { draw, newRun, play, POWERS, upgrade } from '../hooks/game'
import { powerOf } from '../hooks/work'

const BAND = {
  plugin: 'night-shift', component: 'AbovePrompt', requestId: 'site:above-prompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 90, scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const
const bash = (command: string, ran: object = { result: {} }) => powerOf({ tool: 'Bash', command }, ran)

test('real work is recognised', () => {
  expect(powerOf({ tool: 'Edit' }, { result: {} })).toBe('edit')
  expect(powerOf({ tool: 'TaskUpdate', status: 'completed' }, { result: {} })).toBe('task')
  expect(powerOf({ tool: 'TaskUpdate', status: 'in_progress' }, { result: {} })).toBe(null)
  for (const c of ['npm test', 'pnpm run test', 'cd a && pytest -q', 'cargo test', 'node a/rules.test.js 1']) expect(bash(c)).toBe('pass')
  expect(bash('npm test', { isError: true, result: 'x' })).toBe('fail')
  expect(bash('npm test | tail -3', { result: { stdout: 'Tests: 2 failed, 5 passed' } })).toBe('fail')
  expect(bash('npm test', { result: { stdout: '5 passed, 0 failed' } })).toBe('pass')
  expect(bash('git add . && git commit -m "x"')).toBe('commit')
  expect(bash('gh pr merge 3 --squash')).toBe('merge')
})
test('talking about work is not work', () => {
  expect(bash('echo "npm test"')).toBe(null)
  expect(bash("cat > a.md <<'E'\nrun npm test and git commit\nE\nls")).toBe(null)
  expect(bash('git log')).toBe(null)
})
test('every night differs, and the same seed repeats', () => {
  const kind = (n: number) => { const s = newRun(n); return [s.mood, s.hall, s.mix, s.weapons] }
  expect(kind(5)).toEqual(kind(5))
  expect(new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(kind(i * 977)))).size).toBeGreaterThan(25)
})
test('the biggest fight still fits in a picture', () => {
  const s = newRun(4)
  s.t = 140 * 25
  for (let i = 0; i < 20; i++) upgrade(s)
  for (let i = 0; i < 6; i++) POWERS.fail(s)
  s.max = s.hp = 10
  expect(draw(play(s, 90, 'x', 'fail'), 720).length).toBeLessThan(131072)
})
test('it fights while Claude works and rests after', async ($, on) => {
  const clock = mock.clock(on)
  void clock
  on('command.register', () => ({ value: { command: 'night-shift' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const svg = async () => String(((await ui.find({ type: 'Svg' })) as { props?: { source?: string } } | undefined)?.props?.source)
  expect(await svg()).toMatch(/Resting/)
  await $.turn.start({ text: 'hi', turnId: 't' })
  expect(await svg()).not.toMatch(/Resting/)
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  expect(await svg()).toMatch(/Tests passed/)
  await $.turn.complete({ turnId: 't', answer: '', durationMs: 1, isAborted: false, reason: 'answer' })
  expect(await svg()).toMatch(/Resting/)
  await ui.unmount()
})
