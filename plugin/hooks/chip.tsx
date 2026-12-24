import type { ClientModule } from 'claude-code'

import { COLORS, isLevel, ULTRA, walk } from './ladder'

export type ChipProps = {
  base: string | null
  taps: number
  epoch: number
  /** Where the +1 sits in the region, in cells from its left edge. */
  at: number
  columns: number
  /** False where a button elsewhere takes the taps, and only the shells draw here. */
  hasChip: boolean
}

export const ROWS = 7
const FRAME = 33
const FLIGHT = 16 // frames in the air
const BLAST = 9 // frames exploding
const FLASH = 5 // frames a new level name stays white
const GOLD = '#ffcd28'
const ICE = '#6ecdff'
const SMOKE = ['#d8d4c4', '#a8a59b', '#77767a', '#4c4c57']
const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc']

/** `sent` is the level itself, launched straight up as its message goes. */
type Shell = { id: number; sign: 1 | -1; age: number; sent?: string }
type State = { epoch: number; taps: number; shells: Shell[]; frame: number; changed: number }
type Bit = { x: number; y: number; glyph: string; color: string }

/** The +1 over the model picker, and the shells it lobs: gold right, icy left. */
const Chip: ClientModule<ChipProps, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { at, columns, hasChip } = props
  const floor = ROWS - 1
  const nameOf = (taps: number) => (isLevel(props.base) ? walk(props.base, taps).rung : `+${taps}`)
  const shell = (tap: number, age = 0): Shell => ({
    id: tap,
    sign: isLevel(props.base) ? walk(props.base, tap).sign : 1,
    age,
  })

  let state = surface.state
  if (!state) {
    const { epoch, taps } = props
    const shells = taps > 0 && !hasChip ? [shell(taps)] : []
    state = { epoch, taps, shells, frame: 0, changed: 0 }
    surface.setState(state)
    surface.every(FRAME, () => {
      const now = surface.state
      if (!now || (now.shells.length === 0 && now.taps === 0)) return
      const shells = now.shells
        .map(one => ({ ...one, age: one.age + 1 }))
        .filter(one => one.age < FLIGHT + BLAST)
      surface.setState({ ...now, shells, frame: now.frame + 1 })
    })
  } else if (props.epoch !== state.epoch) {
    // A new epoch with nothing picked: the message went, and its level goes with it.
    const isSent = state.taps > 0 && props.taps === 0
    const sent: Shell[] = isSent ? [{ id: 0, sign: 1, age: 0, sent: nameOf(state.taps) }] : []
    state = { ...state, epoch: props.epoch, taps: props.taps, shells: [...state.shells, ...sent] }
    surface.setState(state)
  } else if (props.taps > state.taps) {
    const fresh: Shell[] = []
    for (let tap = state.taps + 1; tap <= props.taps; tap++) {
      fresh.push(shell(tap, -3 * fresh.length))
    }
    state = {
      ...state, taps: props.taps, shells: [...state.shells, ...fresh], changed: state.frame,
    }
    surface.setState(state)
  }

  if (hasChip) {
    // Counted here first, so a tap answers at once however far away the session runs.
    surface.onPointer(event => {
      const now = surface.state
      if (!now || event.type !== 'down') return
      if (event.y < floor || event.x < at - 1 || event.x > at + 2) return
      const taps = now.taps + 1
      surface.setState({ ...now, taps, shells: [...now.shells, shell(taps)], changed: now.frame })
      surface.post({ taps, epoch: now.epoch })
    })
  }

  const { frame } = state
  const colorOf = (rung: string, shift = 0) =>
    rung === ULTRA
      ? (RAINBOW[Math.floor(frame / 3 + shift) % RAINBOW.length] ?? GOLD)
      : (COLORS[rung] ?? GOLD)

  const bits: Bit[] = []
  for (const one of surface.isMotionReduced ? [] : state.shells) {
    if (one.age < 0) continue
    const up = floor - 1
    const middle = at + 0.5
    const reach = one.sent !== undefined ? 0 : one.sign * (6 + (one.id % 3))
    // A mortar's path, burst a little past its top.
    const place = (t: number) => ({
      x: middle + reach * t,
      y: up - (up - 0.6) * (one.sent !== undefined ? t : 4 * t * 0.72 * (1 - t * 0.72)),
    })
    const color = one.sent !== undefined ? colorOf(one.sent) : one.sign > 0 ? GOLD : ICE
    const t = one.age / FLIGHT
    SMOKE.forEach((shade, i) => {
      const behind = t - 0.1 - i * 0.09
      if (behind > 0 && behind < 1) bits.push({ ...place(behind), glyph: i < 2 ? '•' : '·', color: shade })
    })
    if (t < 1) {
      const spot = place(t)
      const glyph = one.sent ?? (one.sign > 0 ? '+1' : '−1')
      bits.push({ x: spot.x - glyph.length / 2 + 0.5, y: spot.y, glyph, color: one.age < 3 ? '#ffffff' : color })
      continue
    }
    const burst = (one.age - FLIGHT) / BLAST
    const from = place(1)
    const sparks = one.sent !== undefined ? 10 : 7
    for (let i = 0; i < sparks; i++) {
      const angle = (i / sparks) * Math.PI * 2 + one.id
      const speed = 2 + ((i * 7 + one.id * 3) % 5) * 0.45
      bits.push({
        x: from.x + Math.cos(angle) * speed * 1.5 * burst,
        y: from.y + Math.sin(angle) * speed * 0.6 * burst + burst * burst,
        glyph: burst < 0.35 ? '✦' : burst < 0.7 ? '•' : '·',
        color: burst < 0.2 ? '#ffffff' : one.sent !== undefined ? colorOf(one.sent, i) : color,
      })
    }
  }

  const rung = nameOf(state.taps)
  const isFresh = frame - state.changed < FLASH
  return (
    <Box width={columns} height={ROWS}>
      {bits
        .filter(bit => bit.x >= 0 && bit.x + bit.glyph.length <= columns && bit.y >= 0 && bit.y <= floor)
        .map(bit => (
          <Box position="absolute" left={bit.x} top={bit.y}>
            <Text bold color={bit.color}>{bit.glyph}</Text>
          </Box>
        ))}
      {hasChip && state.taps > 0 && (
        <Box position="absolute" top={floor - 1} left={Math.max(0, Math.min(at, columns - rung.length))}>
          {[...rung].map((letter, i) => (
            <Text bold color={isFresh ? '#ffffff' : colorOf(rung, i)}>{letter}</Text>
          ))}
        </Box>
      )}
      {hasChip && (
        <Box position="absolute" top={floor} left={at}>
          <Text dimColor={state.taps === 0} color={state.taps > 0 ? colorOf(rung) : undefined}>+1</Text>
        </Box>
      )}
    </Box>
  )
}

export default Chip
