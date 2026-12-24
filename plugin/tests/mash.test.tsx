import { expect, mock, test } from 'claude-code/testing'

import { typedTaps, walk } from '../hooks/ladder'

/** Every word drawn, letters joined as they stand. */
function shown(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(shown).join('')
  if (typeof node !== 'object' || node === null) return ''
  const { type, props, children } = node as { type?: string; props?: { children?: unknown }; children?: unknown }
  const inside = shown(children ?? props?.children)
  return type === 'Box' ? ` ${inside} ` : inside
}

const VIEW = { isWorking: false, view: {} } as const
const BESIDE = {
  plugin: 'mash-to-think', component: 'BesidePrompt', requestId: 'site:beside-prompt', surface: 'desktop',
  props: { ...VIEW, maxColumns: 0, floatRows: 20, floatColumns: 80 },
} as const

test('walks up to ultrathink and back down', () => {
  expect([1, 2, 3, 4, 5, 6].map(n => walk('medium', n).rung).join(' ')).toBe(
    'high xhigh max ultrathink max xhigh',
  )
  expect(walk('medium', 5).sign).toBe(-1)
})

test('only pluses standing alone at the end count as taps', () => {
  expect(typedTaps('fix this ++').taps).toBe(2)
  expect(typedTaps('fix this ++').text).toBe('fix this')
  expect(typedTaps('port it to C++').taps).toBe(0)
  expect(typedTaps('++').taps).toBe(0)
})

test('tapping the +1', async ($, on) => {
  mock.clock(on)
  on('state.get', (_, e) => ({
    value: { value: e.key === 'base' ? 'medium' : undefined, version: 1 },
  }))
  const ui = await $.ui.mount(BESIDE)
  const words = async () => shown(await ui.drawn({ in: 'chip' }))
  expect(await words()).toMatch(/\+1/)
  expect(await words()).not.toMatch(/high|max/)

  const tap = () => ui.pointer({ type: 'down', x: 10, y: 6, button: 'left', in: 'chip' })
  // Beside the +1 rather than on it.
  await ui.pointer({ type: 'down', x: 2, y: 6, button: 'left', in: 'chip' })
  expect(await words()).not.toMatch(/high/)

  await tap()
  expect(await words()).toMatch(/ high /)
  for (let i = 0; i < 3; i++) await tap()
  expect(await words()).toMatch(/ultrathink/)
  await ui.advance(1000)
  expect(await words()).not.toMatch(/−1/)
  await tap()
  await ui.advance(100)
  expect(await words()).toMatch(/−1/)
  expect(await words()).toMatch(/ max /)
  await ui.unmount()
})
test('a boost reaches one message, then the level goes back', async ($, on) => {
  const sent: unknown[] = []
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.step', async function* (_, e) {
    sent.push(e.effort)
    return { turnId: e.turnId, index: e.index, answer: 'ok', toolUses: [], stopReason: 'end_turn', usage: null } as never
  })
  let turn = 0
  const say = async (text: string) => {
    const result = await $.prompt.submit({ text, origin: { kind: 'composer' } } as never)
    turn += 1
    for (let index = 0; index < 2; index++) {
      const steps = $.turn.step({
        turnId: `turn-${turn}`, index, model: 'claude-test', messageCount: 1, effort: 'medium',
      })
      while (!(await steps.next()).done);
    }
    return result.text
  }

  expect(await say('plain')).toBe('plain')
  expect(await say('look closer ++')).toBe('look closer')
  expect(await say('go all out ++++')).toBe('go all out ultrathink')
  expect(await say('plain again')).toBe('plain again')
  expect(sent.join(' ')).toBe('medium medium xhigh xhigh max max medium medium')
})
