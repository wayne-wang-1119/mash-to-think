import type { ClientSurface } from 'claude-code'

import { aim, go, newGame, paint, runs, tick } from './game'
import type { Game, Level } from './game'

type Held = { game: Game; frame: number }
const STEP = 50

/** Runs on the drawing thread: the whole game, from the first click to the result. */
export default function Arcade(props: { level: Level; seed: number; rows: number }, surface: ClientSurface<Held>) {
  const { Box, Text } = surface.elements
  const wide = Math.max(40, Math.min(110, surface.columns)), tall = Math.max(20, Math.min(60, props.rows))
  if (!surface.state) {
    if (surface.columns > 0) {
      const game = newGame(props.level, wide, tall, props.seed)
      let frame = 0, isSent = false
      surface.setState({ game, frame })
      surface.every(STEP, () => {
        tick(game, STEP / 1000)
        if (game.result && !isSent) { isSent = true; surface.post({ result: { ...game.result } }) }
        surface.setState({ game, frame: ++frame })
      })
      surface.onPointer(e => {
        if (e.type === 'down') { go(game); game.bot.isHeld = true }
        if (e.type === 'up') game.bot.isHeld = false
        if (e.type === 'down' || e.type === 'move') aim(game, e.y)
      })
      surface.onKey(e => {
        go(game)
        if (e.key === 'up' || e.key === 'down') aim(game, game.bot.want + (e.key === 'up' ? -3 : 2))
        // Keys never say when they are let go, so each press is a short burst.
        if (e.key === ' ' || e.key === 'space' || e.key === 'return') game.bot.fire = 0.55
      })
    }
    return <Box width="100%" height={tall}><Text> </Text></Box>
  }
  return (
    <Box flexDirection="column" mono width="100%">
      {paint(surface.state.game).map(row => <Text wrap="truncate-end">{runs(row).map(c => <Text color={c.fg} backgroundColor={c.bg}>{c.ch}</Text>)}</Text>)}
    </Box>
  )
}
