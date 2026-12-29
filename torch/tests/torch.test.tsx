import type { SessionMessage } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { banner, card, wrap } from '../hooks/draw'
import { aim, go, newGame, paint, runs, tick, topOf } from '../hooks/game'
import type { Level } from '../hooks/game'
import { cardsOf, readLevel } from '../hooks/level'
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
  expect(split(CHAT).all.length).toBe(5)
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
  await ui.press({ key: 'hand' })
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

const LEVEL: Level = {
  cards: ['make it blue not red', 'idk', 'ok', 'the visuals suck and the mechanics suck', 'side panel only', 'lol', 'hmm', 'ship it on friday', 'why', 'nope'].map((text, i) => ({ id: `c${i}`, text, tokens: 400 * i })),
  asks: [{ id: 'c0', say: 'what color did i want' }, { id: 'c7', say: 'when do we ship' }], roast: 'You type like the keyboard is on fire.',
}
/** Plays a whole game: burns what `burns` says yes to. */
const run = (burns: (id: string) => boolean, seed = 7) => {
  const g = newGame(LEVEL, 62, 40, seed)
  go(g)
  for (let i = 0; i < 4000 && !g.result; i++) {
    const b = g.blocks.find(x => x.isLanded && burns(x.id))
    g.bot.isHeld = Boolean(b)
    if (b) aim(g, Math.round(b.y))
    tick(g, 0.05)
    if (i % 9 === 0) paint(g)
  }
  return g.result!
}
test('playing well, badly and not at all end differently', () => {
  const good = run(id => id !== 'c0' && id !== 'c7'), bad = run(() => true), idle = run(() => false)
  expect(good.ending).toBe('legend')
  expect(good.burned.includes('c0') || good.burned.includes('c7')).toBe(false)
  expect(good.burned.length > 4).toBe(true)
  expect(bad.kept).toBe(0)
  expect(bad.ending === 'legend').toBe(false)
  expect(idle.burned.length).toBe(0)
})
test('every frame fits its room and stays small', () => {
  for (const [w, h] of [[40, 20], [62, 40], [110, 60]] as const) {
    const g = newGame(LEVEL, w, h, 3)
    go(g)
    for (let i = 0; i < 500; i++) {
      g.bot.isHeld = i % 60 > 25
      aim(g, topOf(g) + (i % h)); tick(g, 0.05)
      const rows = paint(g)
      expect(rows.length).toBe(h)
      expect(rows.every(r => r.length === w)).toBe(true)
      if (i % 25 === 0) expect(JSON.stringify(rows.map(runs)).length < 95000).toBe(true)
    }
  }
})
test('any answer from Claude makes a playable level', () => {
  const cards = cardsOf(LEVEL.cards.map(c => ({ ...c, replies: 1 })))
  for (const text of ['', 'sorry', '{"asks":5}', '{"asks":[{"n":99,"say":"x"},null]}', 'null', '[1]']) expect(readLevel(cards, text).asks.length > 0).toBe(true)
  const level = readLevel(cards, 'Here: {"asks":[{"n":8,"say":"when"},{"n":1,"say":"color?"},{"n":1,"say":"twice"}],"roast":"hi"}')
  expect(level.asks.map(a => a.id)).toEqual(['c0', 'c7'])
  expect(level.roast).toBe('hi')
})
test('Play makes a level and draws the arcade', async ($, on) => {
  on('session.messages', () => ({ value: [...'abcdef'].flatMap((c, i) => [me(`message ${c}`, i), it('ok')]) }))
  on('model.complete', () => ({ value: { isAnswered: true, text: '{"asks":[{"n":1,"say":"what was first"}],"roast":"hi"}', usage: {} } }) as never)
  on('clock.now', () => ({ value: 5 }))
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    // The game goes on when the panel is drawn again somewhere else.
    if (surface === 'terminal') await ui.press({ key: 'play' })
    expect(Boolean(await ui.find({ key: 'arcade' }))).toBe(true)
    expect(Boolean(await ui.find({ type: 'Text', text: /unmounted|not a function/ }))).toBe(false)
    await ui.unmount()
  }
})
test('slash commands are never burned, and never counted', () => {
  const chat = [me('idk', 1), it('ok'), me('/review the diff', 2), it('found a bug'), me('<command-name>/x</command-name>', 3), it('did x'), me('/home/me is broken', 4), it('ok'), me('/compact torch: forget what is on fire', 5)]
  expect(split(chat).parts.map(p => p.text)).toEqual(['idk', '/home/me is broken'])
  const left = without(chat, [{ fromEnd: 1, text: 'idk' }])
  expect('messages' in left && left.messages.map(m => m.text)[1]).toBe('found a bug')
  expect('messages' in left && left.messages.length).toBe(7)
})
test('the flame never burns the card next to the one it is aimed at', () => {
  const g = newGame({ ...LEVEL, asks: [] }, 62, 40, 1)
  go(g)
  while (g.blocks.filter(b => b.isLanded).length < 3) tick(g, 0.05)
  const [below, target, above] = g.blocks.map(b => b.id)
  aim(g, Math.floor(g.blocks[1]!.y)); for (let i = 0; i < 12; i++) tick(g, 0.05)
  g.bot.isHeld = true
  while (!g.burned.length) tick(g, 0.05)
  expect(g.burned).toEqual([target])
  expect(g.blocks.slice(0, 2).map(b => [b.id, b.heat])).toEqual([[below, 0], [above, 0]])
})
