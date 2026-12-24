import { expect, test } from 'claude-code/testing'

import { typedTaps, walk } from '../hooks/ladder'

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
