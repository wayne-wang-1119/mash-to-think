import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { RELICS, WEAPONS } from './content'
import type { Weapon } from './content'
import { draw, rest } from './draw'
import { copy, NEW_LIFE, newRun, play, POWERS, ROOMS } from './game'
import type { Beat, Power, Run } from './game'
import { fileOf, powerOf } from './work'

const PANE = 'night-shift'
const picture = atom({ plugin: 'night-shift', key: 'picture' } as const, 0)
const isOff = atom({ plugin: 'night-shift', key: 'isOff' } as const, false)

/** A picture holds 9 seconds of play and is replaced after 7, so it never runs out. */
const HOLDS = 90
const LASTS = 7000
/** Raised when a stored run no longer fits the rules. */
const SAVE = 2

let run: Run | null = null
let beat: Beat | null = null
let startedAt = 0
let queue: { power: Power; file?: string | undefined }[] = []
let timer: { cancel: () => void } | null = null
let drawn: { n: number; svg: string } | null = null

/** The run as it stands this moment, part way through the picture on screen. */
const current = (now: number): Run =>
  beat ? beat.saves[Math.min(beat.saves.length - 1, Math.max(0, Math.round((now - startedAt) / 500)))]! : run ?? newRun(now)
const show = ($: EngineInterface) => update($, picture, n => n + 1)
const open = ($: EngineInterface) => $.ui.open({ id: PANE, title: 'Night Shift', columns: 52 })

const advance = async ($: EngineInterface) => {
  const now = await $.clock.now()
  const s = copy(current(now)), last = queue.at(-1)?.power, notes = queue.map(q => POWERS[q.power](s, q.file))
  // A burst of edits is said once.
  const edits = queue.filter(q => q.power === 'edit').length
  beat = play(s, HOLDS, last === 'edit' && edits > 1 ? `${edits} edits: +${edits * 4}% damage` : notes.at(-1), last)
  queue = []
  startedAt = now
  await show($)
}
const stop = async ($: EngineInterface) => {
  timer?.cancel()
  timer = null
  if (queue.length) await advance($)
  run = current(await $.clock.now())
  beat = null
  await show($)
  await $.store.set('save', { v: SAVE, run })
}
const begin = async ($: EngineInterface) => {
  if (timer || (await read($, isOff))) return
  timer = $.clock.every(LASTS, () => void advance($))
  await advance($)
}
const turn = async ($: EngineInterface, off: boolean) => {
  await update($, isOff, () => off)
  await $.store.set('isOff', off)
  if (off && timer) await stop($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'night-shift', description: 'Show or hide the Night Shift game panel' })
    const off = (await $.store.get('isOff')) === true
    await update($, isOff, () => off)
    const save = (await $.store.get('save')) as { v?: number; run?: Run } | undefined
    run ??= save?.v === SAVE && save.run ? save.run : newRun(await $.clock.now(), NEW_LIFE)
    await show($)
    if (!off) void open($)
    return next(e)
  })

  on('command.run', { command: 'night-shift' }, async $ => {
    const off = !(await read($, isOff))
    await turn($, off)
    if (off) await $.ui.close({ id: PANE })
    else await open($)
    return { text: off ? 'Night Shift is hidden.' : 'Night Shift is open. It plays while Claude works.' }
  })
  // Closing the panel is asking for it to stay away.
  on('ui.close', { id: PANE }, async ($, e, next) => {
    if (e.origin.kind === 'person') await turn($, true)
    return next(e)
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
      queue.push({ power, file: fileOf(e) })
      // Edits come in bursts, so they wait for the next picture; the rest shows at once.
      if (power !== 'edit') await advance($)
    }
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    const n = await read($, picture)
    if (!run) return next(e)
    const s = beat?.saves[0] ?? run
    const arms = (Object.keys(s.weapons) as Weapon[]).map(w => `${WEAPONS[w][0]} ${s.weapons[w]}`).join(', ')
    const words = `Run ${s.life.runs + 1}, room ${s.room} of ${ROOMS}, ${s.hp} of ${s.max} health. ${arms}`
    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      return <Box flexDirection="column"><Text>{beat ? 'Playing' : 'Resting'}: {words}</Text><Text dimColor>{s.relics.map(r => RELICS[r][0]).join(', ')}</Text></Box>
    }
    if (drawn?.n !== n) drawn = { n, svg: beat ? draw(beat) : rest(run) }
    const { Box, Svg } = $.ui.resolve(e)
    // No width is set, so the picture follows the panel as it is dragged.
    return <Box justifyContent="center"><Svg source={drawn.svg} alt={words} /></Box>
  })
}
