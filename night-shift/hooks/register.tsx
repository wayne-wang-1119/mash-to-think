import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { draw, newRun, play, POWERS, rest, waveOf, WEAPONS } from './game'
import type { Beat, Power, Run, Weapon } from './game'
import { powerOf } from './work'

const picture = atom({ plugin: 'night-shift', key: 'picture' } as const, 0)
const isOff = atom({ plugin: 'night-shift', key: 'isOff' } as const, false)

/** A picture holds 9 seconds of fighting and is replaced after 7, so it never runs out. */
const HOLDS = 90
const LASTS = 7000

let run: Run | null = null
let beat: Beat | null = null
let startedAt = 0
let queue: Power[] = []
let timer: { cancel: () => void } | null = null
let drawn: { key: string; svg: string } | null = null

/** The fight as it stands this moment, part way through the picture on screen. */
const current = (now: number): Run => {
  if (beat) return beat.saves[Math.min(beat.saves.length - 1, Math.max(0, Math.round((now - startedAt) / 500)))] ?? newRun(now)
  return run ?? newRun(now)
}
const show = ($: EngineInterface) => update($, picture, n => n + 1)

const advance = async ($: EngineInterface) => {
  const now = await $.clock.now()
  const s = JSON.parse(JSON.stringify(current(now))) as Run
  let note: string | undefined
  for (const power of queue) if (!s.dead || power === 'merge') note = POWERS[power](s)
  beat = play(s, HOLDS, note, queue.at(-1))
  queue = []
  startedAt = now
  await show($)
}
const stop = async ($: EngineInterface) => {
  timer?.cancel()
  timer = null
  run = current(await $.clock.now())
  beat = null
  await show($)
  await $.store.set('career', { best: Math.max(run.best, waveOf(run)), perks: run.perks, nights: run.n })
}

const begin = async ($: EngineInterface) => {
  if (timer || (await read($, isOff))) return
  timer = $.clock.every(LASTS, () => void advance($))
  await advance($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'night-shift', description: 'Turn the night shift game on or off' })
    if ((await $.store.get('isOff')) === true) await update($, isOff, () => true)
    const had = (await $.store.get('career')) as { best?: number; perks?: number; nights?: number } | undefined
    run ??= newRun(await $.clock.now(), (had?.nights ?? 0) + 1, had?.best ?? 0, had?.perks ?? 0)
    await show($)
    return next(e)
  })

  on('command.run', { command: 'night-shift' }, async $ => {
    const off = !(await read($, isOff))
    await update($, isOff, () => off)
    await $.store.set('isOff', off)
    if (off && timer) await stop($)
    return { text: off ? 'Night shift is off.' : 'Night shift is on. It plays while Claude works.' }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) await begin($)
    return next(e)
  })
  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && timer) await stop($)
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    // Loaded part way through a turn: join in.
    await begin($)
    const ran = await next(e)
    const power = ran.deny === undefined && timer ? powerOf(e, ran) : null
    if (power) {
      queue.push(power)
      // Edits come in bursts, so they wait for the next picture; the rest shows at once.
      if (power !== 'edit') await advance($)
    }
    return ran
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const n = await read($, picture)
    if (e.props.hasSurvey || e.props.isCollapsed || !run || (await read($, isOff))) return next(e)
    const s = beat?.saves[0] ?? run
    const arms = (Object.keys(s.weapons) as Weapon[]).map(w => `${WEAPONS[w]} ${s.weapons[w]}`).join(', ')
    const words = `Night ${s.n}, wave ${waveOf(s)}, ${s.hp} of ${s.max} health. ${arms}`

    if (e.surface === 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text dimColor wrap="truncate-end">{beat ? 'Night shift' : 'Resting'}: {words}</Text>
    }
    const width = Math.round(e.props.bodyColumns * 8)
    const key = `${n}.${width}`
    if (drawn?.key !== key) drawn = { key, svg: beat ? draw(beat, width) : rest(run, width) }
    const { Box, Svg } = $.ui.resolve(e)
    return <Box justifyContent="center"><Svg source={drawn.svg} alt={words} /></Box>
  })
}
