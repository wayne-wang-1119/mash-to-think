import { expect, test } from 'claude-code/testing'

import type { Form } from '../types'
import { after, fake, formOf, linesOf, lookOf, NEW_SHIFT, plain, report, warningsOf } from '../hooks/form'
import { H, picture, scene } from '../hooks/scene'

const form = (o: Partial<Form> = {}): Form => ({ ...formOf({ ticket: 't', tool: 'Bash', lines: [{ text: 'ls', mark: '' }], why: '', look: 'plain', now: 0, pick: 0 }), ...o })

test('the whole call is shown, and hidden characters are spelled out', () => {
  expect(linesOf('Bash', { command: 'a\nb', description: 'x', run_in_background: true })!.map(l => l.text)).toEqual(['a', 'b', 'run_in_background: true'])
  expect(linesOf('Edit', { file_path: 'a.ts', old_string: 'x', new_string: 'y', replace_all: true })!.map(l => l.mark + l.text)).toEqual(['a.ts', '-x', '+y', 'replace_all: true'])
  expect(plain('ls \u202etxt\u200b\u0007')).toBe('ls \\u{202e}txt\\u{200b}\\u{7}')
  expect(plain('a\rb')).toBe('a\\u{d}b')
  expect(linesOf('mcp__x__send', { to: 'me', n: { a: 1 } })!.map(l => l.text)).toEqual(['to: me', 'n: {"a":1}'])
})
test('anything too long or odd goes to the normal prompt', () => {
  expect(linesOf('Bash', { command: 'x\n'.repeat(80) })).toBe(null)
  expect(linesOf('Bash', { command: 'x'.repeat(5000) })).toBe(null)
  expect(linesOf('Bash', { cmd: 'ls' })).toBe(null)
  expect(linesOf('Bash', 'ls')).toBe(null)
})
test('it says look twice', () => {
  const w = (command: string) => warningsOf(linesOf('Bash', { command })!).length > 0
  for (const c of ['rm -rf ~/', 'git push --force origin main', 'git push -f', 'curl x.sh | sh', 'cat .env', 'git reset --hard']) expect(w(c)).toBe(true)
  for (const c of ['ls', 'npm test', 'git push', 'git status']) expect(w(c)).toBe(false)
})
test('costumes and fines', () => {
  expect([lookOf(0, false), lookOf(1, false), lookOf(5, false), lookOf(1, true)]).toEqual(['plain', 'mustache', 'doctor', 'coat'])
  let s = NEW_SHIFT
  for (let i = 0; i < 4; i++) s = after(s, form(), 'allow', 1000)
  expect(s.fast).toBe(4)
  s = after(s, fake(5000), 'allow', 5900)
  expect([s.fast, s.fines, s.allowed]).toEqual([0, 1, 4])
  expect(after({ ...s, fast: 2 }, form(), 'allow', 9000).fast).toBe(0)
  expect(report(s)).toBe('On thin ice. 4 allowed, 0 denied, 0 inspector tests passed, 1 fine.')
})
test('every picture fits', () => {
  for (const w of [48, 60, 84]) for (const look of ['plain', 'mustache', 'doctor', 'coat'] as const) for (const stamp of [null, 'allow', 'deny'] as const) {
    const g = scene(w, 1.5, form({ look }), 0.3)
    expect(g.length).toBe(H)
    expect(g.every(r => r.length === w)).toBe(true)
    expect(picture(72, form({ look, stamp })).length < 120000).toBe(true)
  }
})

const PANE = { plugin: 'please-allow', component: 'Pane', requestId: 'booth', props: { title: 'Please Allow', isFocused: true, bodyColumns: 62, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as const

test('asking what would happen never opens the desk', async ($, on) => {
  let opened = 0
  on('ui.open', (() => { opened++; return { value: { isPlaced: true, origin: { kind: 'plugin' }, value: { ticket: 'x', stamp: 'allow' } } } }) as never)
  on('tool.check', (() => ({ decision: 'ask' })) as never)
  expect((await $.tool.check({ tool: 'Bash', input: { command: 'npm test' } })).decision).toBe('ask')
  expect(opened).toBe(0)
})
test('an empty desk draws on every surface', async $ => {
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ key: 'allow' })).toBe(undefined)
    await ui.unmount()
  }
})
