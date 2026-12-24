import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Shot } from '../types'
import { isLevel, levelOf, typedTaps, ULTRA, walk } from './ladder'
import type { Level } from './ladder'

const base = atom({ plugin: 'mash', key: 'base' } as const, null)
const taps = atom({ plugin: 'mash', key: 'taps' } as const, 0)
const shots = atom({ plugin: 'mash', key: 'shots' } as const, [])

const COLORS: Record<string, string> = {
  low: '#5fb98a', medium: '#3fae66', high: '#d9a400',
  xhigh: '#f08a24', max: '#ee4b4b', [ULTRA]: '#b06cff',
}

export const register: Register = on => {
  /** Taps sent with a message whose first request has not gone out yet. */
  let pending: { taps: number; from: Level | null } | null = null
  /** The one turn that is boosted. */
  let boost: { turnId: string; level: Level } | null = null

  on('prompt.submit', async ($, e, next) => {
    // Commands, and messages nobody typed, leave the taps for the next real one.
    if (e.command || e.isMeta || !['composer', 'bridge', 'sdk'].includes(e.origin.kind)) {
      return next(e)
    }
    const typed = typedTaps(e.text)
    const count = (await read($, taps)) + typed.taps
    if (count === 0) return next(e)

    const known = await read($, base)
    const from = isLevel(known) ? known : null
    pending = { taps: count, from }
    await update($, taps, () => 0)
    const isUltra = from !== null && walk(from, count).rung === ULTRA
    const text = isUltra && !/\bultrathink\b/i.test(typed.text) ? `${typed.text} ${ULTRA}` : typed.text
    const result = await next({ ...e, text })
    if (result.drop !== undefined) {
      pending = null
      await update($, taps, () => count - typed.taps)
    }
    return result
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) return yield* next(e)

    if (boost && boost.turnId !== e.turnId) boost = null
    const isBoosted = boost !== null
    if (!isBoosted && isLevel(e.effort)) {
      const now = e.effort
      if ((await read($, base)) !== now) await update($, base, () => now)
    }
    // A model that takes no effort setting reports none, and is sent none.
    if (pending && isLevel(e.effort)) {
      boost = { turnId: e.turnId, level: levelOf(walk(pending.from ?? e.effort, pending.taps).rung) }
    }
    pending = null
    return yield* next(boost ? { ...e, effort: boost.level } : e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const known = await read($, base)
    const count = await read($, taps)
    const rung = isLevel(known) ? walk(known, count).rung : null

    const fire = async () => {
      const total = (await read($, taps)) + 1
      const from = await read($, base)
      const sign = isLevel(from) ? walk(from, total).sign : 1
      await update($, taps, () => total)
      await update($, shots, old => {
        const shot: Shot = { id: (old[old.length - 1]?.id ?? 0) + 1, sign }
        return [...old, shot].slice(-8)
      })
    }

    return (
      <Box justifyContent="flex-end" alignItems="center" gap="sm">
        {count > 0 && <Text dimColor>next message</Text>}
        {known !== null && <Text dimColor>{count > 0 ? `${known} →` : known}</Text>}
        {count > 0 && (
          <Text bold color={COLORS[rung ?? 'high'] ?? '#d9a400'}>{rung ?? `+${count}`}</Text>
        )}
        <Button key="tap" label="+1" onPress={fire} />
      </Box>
    )
  })

  // No width of its own, so nothing moves: the shells float over the chat.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return next(e)
    const fired = await read($, shots)
    if (fired.length === 0 || e.props.floatRows < 3) return next(e)
    const { Box, Client } = $.ui.resolve(e)
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={0}>
          <Client key="shells" module="./shells.tsx" props={fired} width={26} height={5} />
        </Box>
      </Box>
    )
  })
}
