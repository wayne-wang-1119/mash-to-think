import type { SessionMessage } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { banner, card, wrap } from '../hooks/draw'
import { split, typed, without } from '../hooks/memory'

const me = (text: string, n = 0): SessionMessage => ({ role: 'user', text, toolUses: [], uuid: `u${n}`, handle: `h${n}` })
const it = (text: string, id?: string): SessionMessage => ({ role: 'assistant', text, toolUses: id ? [{ tool_use_id: id, tool: 'Read', input: {} }] : [] })
const out = (id: string): SessionMessage => ({ role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: id, text: 'file' }] } as unknown as SessionMessage)
const CHAT = [me('This session is being continued from before'), me('make it blue', 1), it('', 'a'), out('a'), it('done'), me('idk', 2), it('ok'), me('idk', 3), it('ok'), me('now ship it', 4), it('shipped')]
const PANE = {
  plugin: 'torch', component: 'Pane', requestId: 'torch',
  props: { title: 'Torch', isFocused: false, bodyColumns: 46, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

test('only what the person typed is offered', () => {
  expect(split(CHAT).parts.map(p => p.text)).toEqual(['make it blue', 'idk', 'idk', 'now ship it'])
  expect(split(CHAT).before.length).toBe(1)
  expect(typed(me('<system-reminder>x</system-reminder>\nhey'))).toBe('hey')
  expect(typed(me('<command-name>/compact</command-name>'))).toBe(null)
})
test('a message goes with its replies and tool calls, and nothing else does', () => {
  const left = without(CHAT, [{ fromEnd: 3, text: 'make it blue' }, { fromEnd: 1, text: 'idk' }])
  expect('messages' in left && left.messages.map(m => m.handle ?? m.text)).toEqual(['h0', 'h2', 'ok', 'h4', 'shipped'])
})
test('nothing is burned when it would be the wrong thing', () => {
  expect('skip' in without(CHAT, [{ fromEnd: 2, text: 'make it blue' }])).toBe(true)
  expect('skip' in without(CHAT, [{ fromEnd: 9, text: 'idk' }])).toBe(true)
  expect('skip' in without(CHAT, [{ fromEnd: 0, text: 'now ship it' }])).toBe(true)
  expect('skip' in without(CHAT, [])).toBe(true)
  const tied = [me('a', 1), it('', 'z'), me('b', 2), out('z'), me('c', 3)]
  expect('skip' in without(tied, [{ fromEnd: 2, text: 'a' }])).toBe(true)
})
test('drawings hold any text and stay small', () => {
  const entry = { id: 'x', text: `<script>&"${'😀'.repeat(300)}\u0000 end`, replies: 1, tokens: 1234567 }
  for (const w of [240, 460, 900]) for (const burnt of [false, true]) {
    const s = card(w, entry, burnt)
    expect(s.includes('<script')).toBe(false)
    expect(s.length < 60000).toBe(true)
  }
  expect(banner(460, 0, 0, 0, '').startsWith('<svg')).toBe(true)
  expect(wrap('a '.repeat(200), 20).length).toBe(2)
})
test('tap, confirm, forget', async ($, on) => {
  let chat = CHAT, asked = 0, ran = ''
  on('command.register', () => ({ value: { command: 'torch' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('store.get', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: chat }))
  // Reached only by a compaction that Torch left alone.
  on('session.compact', () => { asked++; return { messages: [me('summary')] } })
  on('command.run', { command: 'compact' }, async (_, e) => { ran = e.args; return { text: '' } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ key: 'u4' })).toBe(undefined)
  expect(await ui.find({ key: 'arm' })).toBe(undefined)
  await ui.press({ key: 'u1' })
  await ui.press({ key: 'u2' })
  await ui.press({ key: 'u2' })
  await ui.press({ key: 'arm' })
  expect(Boolean(await ui.find({ type: 'Text', text: /will forget this message/ }))).toBe(true)
  await ui.press({ key: 'burn' })
  expect(ran).toBe('torch: forget what is on fire')

  // An ordinary /compact is the engine's own, even with something picked.
  await $.session.compact({ trigger: 'manual', messages: chat })
  expect(asked).toBe(1)
  const done = await $.session.compact({ trigger: 'manual', messages: chat, instructions: ran })
  expect(asked).toBe(1)
  expect(done.messages?.map(m => m.handle ?? m.text)).toEqual(['h0', 'h2', 'ok', 'h3', 'ok', 'h4', 'shipped'])
  await ui.unmount()
})
test('it draws on every surface', async ($, on) => {
  on('session.messages', () => ({ value: CHAT }))
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(Boolean(ui)).toBe(true)
    await ui.unmount()
  }
})
