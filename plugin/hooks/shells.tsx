import type { ClientModule } from 'claude-code'

import type { Shot } from '../types'

const FRAME = 33
const FLIGHT = 17 // frames in the air
const BLAST = 6 // frames exploding
const START = 15
const FLOOR = 4

type Flying = Shot & { age: number }
type State = { seen: number; flying: Flying[] }

/** Lobs a yellow +1 to the right or an icy -1 to the left, then pops it. */
const Shells: ClientModule<Shot[], State> = (shots, surface) => {
  const { Box, Text } = surface.elements
  let state = surface.state

  if (!state) {
    // The newest shot is what brought this drawing up; older ones are history.
    const last = shots[shots.length - 1]
    state = { seen: last?.id ?? 0, flying: last ? [{ ...last, age: 0 }] : [] }
    surface.setState(state)
    surface.every(FRAME, () => {
      const now = surface.state
      if (!now || now.flying.length === 0) return
      const flying = now.flying
        .map(shell => ({ ...shell, age: shell.age + 1 }))
        .filter(shell => shell.age < FLIGHT + BLAST)
      surface.setState({ ...now, flying })
    })
  } else {
    const { seen } = state
    const fresh = shots.filter(shot => shot.id > seen)
    if (fresh.length > 0) {
      state = {
        seen: fresh[fresh.length - 1]?.id ?? seen,
        flying: [...state.flying, ...fresh.map((shot, i) => ({ ...shot, age: -3 * i }))],
      }
      surface.setState(state)
    }
  }

  return (
    <Box width={26} height={5}>
      {(surface.isMotionReduced ? [] : state.flying).filter(shell => shell.age >= 0).map(shell => {
        const t = Math.min(1, shell.age / FLIGHT)
        const reach = 7 + (shell.id % 3)
        const isBlast = shell.age >= FLIGHT
        const glyph = isBlast ? (shell.age - FLIGHT < 3 ? '✸' : '·') : shell.sign > 0 ? '+1' : '−1'
        return (
          <Box
            position="absolute"
            left={START + shell.sign * reach * t}
            top={FLOOR - 4 * (FLOOR - 0.3) * t * (1 - t)}
          >
            <Text bold color={shell.sign > 0 ? '#ffcd28' : '#6ecdff'}>{glyph}</Text>
          </Box>
        )
      })}
    </Box>
  )
}

export default Shells
