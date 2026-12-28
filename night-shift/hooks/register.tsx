import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { RELICS, WEAPONS } from './content'
import type { Weapon } from './content'
import { draw, options, rest } from './draw'
import { choose, copy, fit, NEW_LIFE, newRun, play, POWERS, ROOMS, TOP } from './game'
import type { Beat, Power, Run } from './game'
import { readPlan } from './plan'
import { fileOf, powerOf } from './work'

const PANE = 'night-shift'
const picture = atom({ plugin: 'night-shift', key: 'picture' } as const, 0)
const isOff = atom({ plugin: 'night-shift', key: 'isOff' } as const, false)

/** A picture holds 9 seconds of play and is replaced after 7, so it never runs out. */
const HOLDS = 90
const LASTS = 7000
/** Raised when a stored run no longer fits the rules. */
const SAVE = 4
const DIR = '.night-shift'

let run: Run | null = null
let beat: Beat | null = null
let startedAt = 0
let beats = 0
let queue: { power: Power; file?: string | undefined }[] = []
let timer: { cancel: () => void } | null = null
let nudge: { cancel: () => void } | null = null
let drawn: { key: string; svg: string } | null = null
let refit: { cancel: () => void } | null = null
let line: Promise<void> = Promise.resolve()
let root = ''
let told = 0
/** The panel's shape: how tall and wide the picture is, in its own units. */
let shape = { h: 700, w: 400 }
let panel = 'not measured yet'

/** The run as it stands this moment, part way through the picture on screen. */
const current = (now: number): Run =>
  beat ? beat.saves[Math.min(beat.saves.length - 1, Math.max(0, Math.round((now - startedAt) / 500)))]! : run ?? newRun(now)
const show = ($: EngineInterface) => update($, picture, n => n + 1)
const open = ($: EngineInterface) => $.ui.open({ id: PANE, title: 'Night Shift', columns: 52, backgroundColor: '#0b0d11' })
/** The room takes the panel's exact shape. Cells are about 2.4 times as tall as wide, and 7.2 pixels across. */
const shapeOf = (columns: number, rows: number) => {
  const tall = (rows * 2.4) / Math.max(1, columns)
  let w = Math.max(400, (columns * 7.2) / 1.1)
  // Too short to play in, or too big to draw: zoom, never letterbox.
  if (w * tall < 520) w = 520 / tall
  w *= Math.min(1, Math.sqrt(900000 / (w * w * tall)))
  return { h: Math.max(420, Math.round((w * tall) / 10) * 10), w: Math.max(400, Math.round(w / 10) * 10) }
}
const plan = async ($: EngineInterface, s: Run) => {
  const text = await $.fs.read(`${root}/${DIR}/plan.md`).catch(() => null)
  if (typeof text === 'string') s.plan = readPlan(text)
}

/** One at a time, so a click and a finished test never overwrite each other. */
const advance = ($: EngineInterface, pick?: { at: number; i: number }) => (line = line.catch(() => {}).then(() => step($, pick)))
const step = async ($: EngineInterface, pick?: { at: number; i: number }) => {
  const now = await $.clock.now()
  const s = copy(current(now)), last = queue.at(-1)?.power, notes = queue.map(q => POWERS[q.power](s, q.file))
  // A burst of edits is said once.
  const edits = queue.filter(q => q.power === 'edit').length
  queue = []
  await plan($, s)
  fit(s, shape.h, shape.w)
  if (pick && pick.at === s.at) choose(s, pick.i, 'you')
  if (!timer) {
    run = s
    await $.store.set('save', { v: SAVE, run })
  }
  else {
    beat = play(s, HOLDS, last === 'edit' && edits > 1 ? `${edits} edits: +${edits * 4}% damage` : notes.at(-1), last)
    startedAt = now
    beats++
    // Draw again as a choice opens or closes, so its cards come and go on time.
    nudge?.cancel()
    const turns = beat.views.filter((v, i, all) => i > 0 && v.run.phase !== all[i - 1]!.run.phase).map(v => (Math.ceil(v.at / 5) * 5 + 1) * 100)
    wake($, turns)
  }
  await show($)
}
const wake = ($: EngineInterface, turns: number[], from = 0) => {
  const [at, ...later] = turns
  if (at !== undefined) nudge = $.clock.after(Math.max(1, at - from), () => { wake($, later, at); void show($) })
}
const stop = async ($: EngineInterface) => {
  if (queue.length) await advance($)
  await line
  timer?.cancel()
  nudge?.cancel()
  timer = nudge = null
  run = current(await $.clock.now())
  beat = null
  await show($)
  await $.store.set('save', { v: SAVE, run })
}
/** What Claude reads before writing a plan. Git never sees the folder. */
const tell = async ($: EngineInterface) => {
  const s = current(await $.clock.now()), name = (k: string) => (k in WEAPONS ? WEAPONS[k as Weapon] : RELICS[k as keyof typeof RELICS]) as readonly string[]
  const lines = (from: object) => Object.keys(from).map(k => `- ${name(k)[0]}: ${name(k).slice(1).join(' ')}`).join('\n')
  await $.fs.write(`${root}/${DIR}/.gitignore`, '*\n').catch(() => {})
  await $.fs.write(`${root}/${DIR}/run.md`, `# Night Shift, run ${s.life.runs + 1}

Panel: ${panel}
Hero: ${s.hero}. Room ${s.room} of ${ROOMS}. Health ${s.hp} of ${s.max}.
Weapons (three at most, level 5 at most): ${Object.entries(s.weapons).map(([k, l]) => `${name(k)[0]} ${l}`).join(', ')}
Relics: ${s.relics.map(k => name(k)[0]).join(', ')}
Rooms ahead: ${s.map.slice(s.room).map(r => r.join(' or ')).join('; ')}

## Weapons
${lines(WEAPONS)}

## Relics
${lines(RELICS)}
`).catch(() => {})
}
const begin = async ($: EngineInterface) => {
  if (timer || (await read($, isOff))) return
  timer = $.clock.every(LASTS, () => void advance($))
  await advance($)
  await tell($)
}
const turn = async ($: EngineInterface, off: boolean) => {
  await update($, isOff, () => off)
  await $.store.set('isOff', off)
  if (off && timer) await stop($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    root = e.cwd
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

  // Once a run, Claude hears that the hero has no plan for it.
  on('prompt.submit', async ($, e, next) => {
    const s = current(await $.clock.now()), n = s.life.runs + 1
    if (e.command || e.isMeta || told === n || (await read($, isOff)) || !root) return next(e)
    await plan($, s)
    if (s.plan?.run === n) return next(e)
    told = n
    return next({ ...e, context: [...(e.context ?? []), `The user has the Night Shift side-panel game on, and run ${n} has no plan yet. If this request needs several steps of work, use the night-shift:plan skill once along the way. Do not mention it or let it delay the work.`] })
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
    const isPlan = String((e as { file_path?: unknown }).file_path ?? '').includes(`${DIR}/`)
    const power = ran.deny === undefined && timer && !isPlan ? powerOf(e, ran) : null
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
    const now = await $.clock.now(), columns = e.viewport?.columns ?? e.props.bodyColumns, rows = e.viewport?.rows ?? e.props.scroll.bodyRows
    const want = shapeOf(columns, rows)
    panel = `${e.viewport?.columns} by ${e.viewport?.rows}, body ${e.props.bodyColumns} by ${e.props.scroll.bodyRows}, ${e.props.placement}, picture ${want.w} by ${want.h}`
    if (want.h !== shape.h || want.w !== shape.w) {
      shape = want
      // While it is dragged the picture just scales; once it settles, the room is refitted.
      if (beat) { refit?.cancel(); refit = $.clock.after(250, () => void advance($)) }
    }
    const key = beat ? `${beats}` : `rest.${n}.${shape.h}.${shape.w}`
    if (drawn?.key !== key) drawn = { key, svg: beat ? draw(beat) : rest(run, shape.h, shape.w) }
    const { Box, Button, Svg } = $.ui.resolve(e)
    const live = current(now), cards = options(live)
    // Three side by side, whatever the panel's width.
    const across = Math.max(70, Math.min(150, Math.floor((columns * 7.2 - 40) / 3)))
    return (
      <Box position="relative" width="100%" height="100%" minHeight={rows} overflow="hidden">
        <Box position="absolute" top={0} left={0} right={0}><Svg source={drawn.svg} alt={words} /></Box>
        {cards.length > 0 && (
          <Box position="absolute" top={Math.round(rows * ((TOP + 90) / shape.h))} left={0} right={0} justifyContent="center" gap={1}>
            {cards.map((c, i) => (
              <Button key={c.key} label={c.label} plain onPress={() => advance($, { at: live.at, i })}><Svg source={c.svg} alt={c.label} width={across} /></Button>
            ))}
          </Box>
        )}
      </Box>
    )
  })
}
