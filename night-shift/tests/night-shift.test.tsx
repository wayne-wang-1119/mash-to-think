import { expect, mock, test } from 'claude-code/testing'

import { draw, rest } from '../hooks/draw'
import { choose, copy, deal, NEW_LIFE, planned, WAIT, newRun, play, POWERS, ROOMS } from '../hooks/game'
import type { Run } from '../hooks/game'
import { readPlan } from '../hooks/plan'
import { fileOf, powerOf } from '../hooks/work'

const PANE = {
  plugin: 'night-shift', component: 'Pane', requestId: 'night-shift',
  props: { title: 'Night Shift', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const
const LIFE = { ...NEW_LIFE, edits: 99, commits: 9, passes: 9 }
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
test('an edit is shown by file name, made safe to draw', () => {
  expect(POWERS.edit(newRun(1), fileOf({ file_path: '/a/b/game.ts' }))).toBe('game.ts edited: +4% damage')
  expect(POWERS.edit(newRun(1), fileOf({}))).toBe('File edited: +4% damage')
  expect(fileOf({ file_path: '/a/<b>&.ts' })).toBe('b.ts')
  expect(fileOf({ file_path: `/${'x'.repeat(60)}.ts` })?.length).toBe(24)
})
test('talking about work is not work', () => {
  expect(bash('echo "npm test"')).toBe(null)
  expect(bash("cat > a.md <<'E'\nrun npm test and git commit\nE\nls")).toBe(null)
  expect(bash('git log')).toBe(null)
})
/** Plays a whole run, with work done every few pictures, and hands each picture to `see`. */
function whole(seed: number, see: (svg: string) => void = () => {}): Run {
  let s = newRun(seed, LIFE)
  for (let i = 0; i < 200; i++) {
    if (i % 2 === 0) POWERS.edit(s)
    if (i % 7 === 6) POWERS.pass(s)
    const beat = play(s, 90)
    see(draw(beat))
    const end = beat.views.find(v => v.run.phase === 'over')
    if (end) return end.run
    s = beat.saves.at(-1)!
  }
  return s
}
test('runs differ, and the same seed repeats', () => {
  const kind = (n: number) => { const s = newRun(n, LIFE); return JSON.stringify([s.hero, s.map, deal(s)]) }
  expect(kind(5)).toBe(kind(5))
  expect(new Set(Array.from({ length: 40 }, (_, i) => kind(i * 977))).size).toBe(40)
})
test('a run ends, and every picture in it fits', () => {
  let most = 0
  for (const seed of [3, 11]) {
    const s = whole(seed, svg => { most = Math.max(most, svg.length) })
    expect(s.phase).toBe('over')
    expect(s.won ? s.room : s.hp).toBe(s.won ? ROOMS : 0)
  }
  expect(most).toBeLessThan(131072)
})
test('a commit brings you back once, and death starts over', () => {
  // Hard enough to be sure of dying.
  const s = newRun(5, { ...LIFE, tier: 30 })
  s.hp = 1; s.relics = []
  const bare = copy(s)
  POWERS.commit(s)
  const lives = (r: Run) => { let n = 0; for (; n < 40; n++) { const b = play(r, 90); if (b.views.some(v => v.run.phase === 'over')) break; r = b.saves.at(-1)! } return n }
  expect(lives(s)).toBeGreaterThan(lives(bare))
  let r: Run = bare
  for (let i = 0; i < 40 && r.life.runs === bare.life.runs; i++) r = play(r, 90).saves.at(-1)!
  for (let i = 0; i < 3; i++) r = play(r, 90).saves.at(-1)!
  expect(r.life.runs).toBeGreaterThan(bare.life.runs)
  expect(r.power).toBe(0)
})
test('a merged pull request lasts beyond the run', () => {
  const s = newRun(5, LIFE)
  POWERS.merge(s)
  expect(newRun(6, s.life).max).toBe(newRun(6, LIFE).max + 1)
  expect(rest(s)).toMatch(/Resting/)
})
/** Plays on until a card is offered. */
function toCards(seed: number): Run {
  let s = newRun(seed, LIFE)
  for (let i = 0; i < 60 && s.phase !== 'cards'; i++) { s.hp = s.max; s = play(s, 20).saves.at(-1)! }
  return s
}
test('a choice waits for you, then the plan decides', () => {
  const s = toCards(4), i = 2, c = s.cards[i]!
  expect(s.phase).toBe('cards')
  expect(play(s, 40).saves.at(-1)!.phase).toBe('cards')
  const mine = copy(s)
  expect(choose(mine, i, 'you')).toBe(true)
  expect(mine.last).toMatch(/^You took/)
  s.plan = readPlan(`run: 1\ncards: nonsense, ${c.w ?? c.r}\nhurt: Rest\nwhy: <b>x`)
  expect(planned(s)).toEqual({ i, by: 'plan' })
  expect(s.plan?.hurt).toEqual(['rest'])
  expect(s.plan?.why).toBe('bx')
  expect(play(s, WAIT + 5).saves.at(-1)!.last).toMatch(/plan took/)
  expect(readPlan('hello')).toBe(null)
})
test('it plays in the side panel while Claude works, and nowhere else', async ($, on) => {
  mock.clock(on)
  const opened: string[] = []
  on('ui.open', (_, e) => { opened.push(e.id); return { value: { isPlaced: true } } })
  on('fs.read', () => ({ deny: 'missing' }))
  on('fs.write', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'night-shift' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(opened).toEqual(['night-shift'])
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
test('a card can be clicked in the panel', async ($, on) => {
  mock.clock(on)
  const s = toCards(4)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('command.register', () => ({ value: { command: 'night-shift' } }))
  on('store.get', (_, e) => ({ value: e.key === 'save' ? { v: 4, run: s } : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('fs.read', () => ({ deny: 'missing' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: `${s.life.runs}-${s.room}-${s.at}-1` })
  const svg = String(((await ui.find({ type: 'Svg' })) as { props?: { source?: string } } | undefined)?.props?.source)
  expect(svg).toMatch(/You took/)
  await ui.unmount()
})
