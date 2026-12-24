import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import { ROWS } from './chip'
import type { ChipProps } from './chip'
import { COLORS, isLevel, levelOf, typedTaps, ULTRA, walk } from './ladder'
import type { Level } from './ladder'

const base = atom({ plugin: 'mash-to-think', key: 'base' } as const, null)
const pick = atom({ plugin: 'mash-to-think', key: 'pick' } as const, { taps: 0, epoch: 0 })

export const register: Register = on => {
  /** Taps sent with a message whose first request has not gone out yet. */
  let pending: { taps: number; from: Level | null } | null = null
  /** The one turn that is boosted. */
  let boost: { turnId: string; level: Level } | null = null

  on('ui.message', async ($, e, next) => {
    const data = e.data as { taps?: unknown; epoch?: unknown } | null
    if (e.element !== 'chip' || typeof data !== 'object' || data === null) return next(e)
    const { taps, epoch } = data
    if (typeof taps === 'number' && Number.isInteger(taps) && taps > 0 && taps < 1000) {
      await update($, pick, old => (old.epoch === epoch && taps > old.taps ? { ...old, taps } : old))
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    // Commands, and messages nobody typed, leave the taps for the next real one.
    if (e.command || e.isMeta || !['composer', 'bridge', 'sdk'].includes(e.origin.kind)) {
      return next(e)
    }
    const typed = typedTaps(e.text)
    const count = (await read($, pick)).taps + typed.taps
    if (count === 0) return next(e)

    const known = await read($, base)
    const from = isLevel(known) ? known : null
    pending = { taps: count, from }
    await update($, pick, old => ({ taps: 0, epoch: old.epoch + 1 }))
    const isUltra = from !== null && walk(from, count).rung === ULTRA
    const text = isUltra && !/\bultrathink\b/i.test(typed.text) ? `${typed.text} ${ULTRA}` : typed.text
    const result = await next({ ...e, text })
    if (result.drop !== undefined) {
      pending = null
      await update($, pick, old => ({ taps: count - typed.taps, epoch: old.epoch + 1 }))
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
    // The desktop app has the small +1 over the model picker instead.
    if (e.props.hasSurvey || e.surface === 'desktop') return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const known = await read($, base)
    const { taps } = await read($, pick)
    const rung = isLevel(known) ? walk(known, taps).rung : `+${taps}`

    return (
      <Box justifyContent="flex-end" alignItems="center" gap="sm">
        {taps > 0 && <Text bold color={COLORS[rung] ?? '#d9a400'}>{rung}</Text>}
        <Button
          key="tap"
          label="+1"
          dimColor
          onPress={() => update($, pick, old => ({ ...old, taps: old.taps + 1 }))}
        />
      </Box>
    )
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return next(e)
    const { taps, epoch } = await read($, pick)
    const hasChip = e.surface === 'desktop'
    if (e.props.floatRows < ROWS || (!hasChip && taps === 0 && epoch === 0)) return next(e)

    const { Box, Client } = $.ui.resolve(e)
    // Just above the message box, over the model picker at its right end. It
    // floats over the chat, so nothing moves.
    const at = 10
    const columns = 20
    const props: ChipProps = { base: await read($, base), taps, epoch, at, columns, hasChip }
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={0}>
          <Client key="chip" module="./chip.tsx" props={props} width={columns} height={ROWS} />
        </Box>
      </Box>
    )
  })
}
