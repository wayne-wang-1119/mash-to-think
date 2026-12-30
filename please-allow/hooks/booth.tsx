import type { ClientSurface } from 'claude-code'

import type { Form } from '../types'
import { H, scene } from './scene'

type Held = { t: number }

/** The checkpoint on the terminal: two pixels to a character. */
export default function Booth(props: { form: Form }, surface: ClientSurface<Held>) {
  const { Box, Text } = surface.elements
  if (!surface.state && surface.columns > 0) {
    let t = 0
    surface.setState({ t })
    surface.every(80, () => { t += 0.08; surface.setState({ t }) })
  }
  const w = Math.max(40, Math.min(84, surface.columns || 60)), t = surface.state?.t ?? 0
  const g = props.form.stamp ? scene(w, 2.4 + t, props.form, props.form.isReal ? t : Math.min(t, 0.7)) : scene(w, t, props.form)
  return (
    <Box flexDirection="column" mono>
      {Array.from({ length: H / 2 }, (_, y) => {
        const top = g[y * 2]!, low = g[y * 2 + 1]!, cells = []
        for (let x = 0; x < w;) { let n = 1; while (x + n < w && top[x + n] === top[x] && low[x + n] === low[x]) n++; cells.push(<Text color={top[x]} backgroundColor={low[x]}>{'▀'.repeat(n)}</Text>); x += n }
        return <Text wrap="truncate-end">{cells}</Text>
      })}
    </Box>
  )
}
