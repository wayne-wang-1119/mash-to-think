export type Card = { id: string; text: string; tokens: number }
/** A level made from the person's own chat. `asks` are things the boss will want to know, by card. */
export type Level = { cards: Card[]; asks: { id: string; say: string }[]; roast: string }
export type Result = { ending: 'legend' | 'survived' | 'replaced'; burned: string[]; score: number; kept: number; asked: number }

type Block = Card & { lines: string[]; y: number; v: number; isLanded: boolean; heat: number; hp: number; flash: number }
type Bit = { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string }
export type Game = {
  w: number; h: number; level: Level; mode: 'ready' | 'play' | 'ask' | 'end'
  queue: ({ card: Card } | { ask: Level['asks'][number] })[]; blocks: Block[]; bits: Bit[]
  burned: string[]; lost: string[]; hearts: number; score: number; kept: number; asked: number; total: number
  gap: number; clock: number; hold: number; hurt: number; shake: number; seed: number
  bot: { y: number; want: number; fire: number; isHeld: boolean }
  boss: { text: string; mood: 'flat' | 'mad' | 'happy'; shown: number }
  ask: Level['asks'][number] | null; result: Result | null
}

export const LEFT = 18
/** Rows the boss and his words take; the rest is the room. */
export const topOf = (g: { h: number }) => (g.h >= 30 ? 12 : 5)
const random = (g: { seed: number }) => { g.seed = (g.seed * 1664525 + 1013904223) >>> 0; return g.seed / 4294967296 }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** Characters that take one cell each, so nothing on screen shifts. */
export const plain = (s: string) => s.replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim()

export function wrap(text: string, chars: number, most: number): string[] {
  const out = ['']
  for (const long of plain(text).split(' ')) {
    const word = long.length > chars ? `${long.slice(0, chars - 2)}..` : long
    const next = out.at(-1) ? `${out.at(-1)} ${word}` : word
    if (next.length <= chars) out[out.length - 1] = next
    else if (out.length < most) out.push(word)
    else { out[most - 1] = `${out[most - 1]!.slice(0, chars - 2)}..`; break }
  }
  return out
}
const say = (g: Game, text: string, mood: Game['boss']['mood'] = 'flat') => { g.boss = { text, mood, shown: 0 } }

export function newGame(level: Level, w: number, h: number, seed: number): Game {
  const queue: Game['queue'] = level.cards.map(card => ({ card }))
  // Each question comes two or three messages after the one it is about.
  for (const [i, ask] of level.asks.entries()) {
    const at = queue.findIndex(q => 'card' in q && q.card.id === ask.id)
    if (at >= 0) queue.splice(Math.min(queue.length, at + 3 + (i % 2)), 0, { ask })
  }
  return {
    w, h, level, mode: 'ready', queue, blocks: [], bits: [], burned: [], lost: [], hearts: 3, score: 0, kept: 0, asked: 0, total: queue.length,
    gap: 0.4, clock: 0, hold: 0, hurt: 0, shake: 0, seed: seed >>> 0 || 1,
    bot: { y: h - 6, want: h - 6, fire: 0, isHeld: false }, boss: { text: 'Burn my noise. Keep what I will ask about.', mood: 'flat', shown: 0 }, ask: null, result: null,
  }
}
const finish = (g: Game) => {
  g.mode = 'end'; g.bot.isHeld = false; g.bot.fire = 0
  const ending = g.hearts <= 0 ? 'replaced' : g.asked > 0 && g.kept === g.asked ? 'legend' : 'survived'
  say(g, ending === 'replaced' ? "I'm switching to a cheaper model." : ending === 'legend' ? 'ok that was kind of impressive' : 'fine. ship it', ending === 'replaced' ? 'mad' : ending === 'legend' ? 'happy' : 'flat')
  g.result = { ending, burned: g.burned, score: g.score, kept: g.kept, asked: g.asked }
}
const spark = (g: Game, x: number, y: number, n: number, colors: string[]) => {
  for (let i = 0; i < n; i++) g.bits.push({ x, y: y * 2, vx: random(g) * 30 - 8, vy: random(g) * -26, age: 0, life: 0.3 + random(g) * 0.6, color: colors[Math.floor(random(g) * colors.length)]! })
}
const hit = (g: Game) => { g.hearts--; g.hurt = 0.9; g.shake = 0.5 }
const drop = (g: Game, card: Card) => {
  const lines = wrap(card.text, g.w - LEFT - 4, 2)
  g.blocks.push({ ...card, lines, y: topOf(g) - lines.length, v: 0, isLanded: false, heat: 0, hp: 0.45 + Math.min(0.45, card.tokens / 20000), flash: 0 })
}
const judge = (g: Game, ask: Level['asks'][number]) => {
  const at = g.blocks.findIndex(b => b.id === ask.id)
  g.asked++
  if (at >= 0) {
    const b = g.blocks[at]!
    g.kept++; g.score += 500; g.blocks.splice(at, 1)
    for (let i = 0; i < 4; i++) spark(g, LEFT + 6 + i * 9, b.y, 6, ['#8fd6a8', '#d8f5e0'])
    say(g, ['oh. you remembered', 'ok good', 'wait you actually listened'][g.kept % 3]!, 'happy')
  } else { hit(g); say(g, "I ALREADY TOLD YOU. \"You're absolutely right!\" stop it", 'mad') }
  g.hold = 2.1; g.ask = null
}
/** Moves everything on by `dt` seconds. */
export function tick(g: Game, dt: number) {
  g.clock += dt; g.hurt = Math.max(0, g.hurt - dt); g.shake = Math.max(0, g.shake - dt)
  g.boss.shown = Math.min(g.boss.text.length, g.boss.shown + dt * 38)
  if (g.mode === 'play') {
    if (g.hold > 0) g.hold -= dt
    else if (g.hearts <= 0) finish(g)
    else if ((g.gap -= dt) < 0) {
      const next = g.queue.shift()
      if (!next) finish(g)
      else if ('ask' in next) { g.mode = 'ask'; g.ask = next.ask; g.hold = 1.2 + next.ask.say.length / 26; say(g, next.ask.say) }
      else { g.gap = 2.3 - (1 - g.queue.length / g.total) * 0.8; drop(g, next.card) }
    }
  } else if (g.mode === 'ask' && g.ask && (g.hold -= dt) < 0) { const ask = g.ask; g.mode = 'play'; judge(g, ask) }

  const top = topOf(g), bot = g.bot
  bot.y += clamp(bot.want - bot.y, -dt * 60, dt * 60); bot.y = clamp(bot.y, top + 0.5, g.h - 2)
  bot.fire = Math.max(0, bot.fire - dt)
  const isFiring = (g.mode === 'play' || g.mode === 'ask') && (bot.isHeld || bot.fire > 0)

  let under = g.h - 1
  for (const b of g.blocks) {
    const tall = b.lines.length + 0.5, goal = under - tall
    if (b.y < goal) { b.v += 70 * dt; b.y = Math.min(goal, b.y + b.v * dt); if (b.y === goal) { b.v = 0; b.isLanded = true } } else { b.y = goal; b.v = 0 }
    under = b.y; b.flash = Math.max(0, b.flash - dt)
  }
  // The pile hit the ceiling: that is what a full memory does.
  if (g.mode === 'play' && g.blocks.some(b => b.isLanded && b.y <= top)) {
    const crushed = g.blocks.splice(0, Math.ceil(g.blocks.length / 2))
    g.lost.push(...crushed.map(b => b.id)); hit(g); g.hold = 1.8
    for (const b of crushed) spark(g, LEFT + 12, b.y, 5, ['#9d8fb0', '#5b5268'])
    say(g, 'MEMORY FULL. half of it got squashed. are you ok', 'mad')
  }
  if (isFiring) {
    for (const b of [...g.blocks]) {
      // Only what the flame is aimed at burns, never its neighbours.
      if (bot.y < b.y || bot.y >= b.y + b.lines.length + 0.5) continue
      b.heat += dt; b.flash = 0.1
      if (b.heat >= b.hp) {
        g.blocks.splice(g.blocks.indexOf(b), 1); g.burned.push(b.id); g.score += 100
        for (let i = 0; i < 5; i++) spark(g, LEFT + 4 + i * 8, b.y + 0.5, 5, ['#f9cf6b', '#e8752f', '#b5432c'])
      }
    }
    if (g.bits.length < 90) g.bits.push({ x: LEFT + 4 + random(g) * (g.w - LEFT - 8), y: bot.y * 2, vx: 20 + random(g) * 20, vy: -4 - random(g) * 18, age: 0, life: 0.3 + random(g) * 0.4, color: random(g) < 0.5 ? '#f9cf6b' : '#e8752f' })
  }
  for (const b of g.blocks) if (!b.flash) b.heat = Math.max(0, b.heat - dt * 0.3)
  for (const p of g.bits) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt }
  g.bits = g.bits.filter(p => p.age < p.life).slice(-120)
}

export type Cell = { ch: string; fg: string; bg: string }
const BG = '#17151c'
/** The room as it stands, one entry per character cell. Each cell without a letter holds two pixels. */
export function paint(g: Game): Cell[][] {
  const { w, h } = g, top = topOf(g), px: string[][] = Array.from({ length: h * 2 }, () => Array(w).fill(BG))
  const letters: (Cell | undefined)[][] = Array.from({ length: h }, () => Array(w))
  const sx = g.shake > 0 ? Math.round(Math.sin(g.clock * 70)) : 0
  const box = (x: number, y: number, bw: number, bh: number, c: string) => {
    for (let j = Math.max(0, Math.round(y)); j < Math.min(h * 2, Math.round(y) + bh); j++) for (let i = Math.max(0, Math.round(x) + sx); i < Math.min(w, Math.round(x) + sx + bw); i++) px[j]![i] = c
  }
  const words = (x: number, row: number, text: string, fg: string) => {
    for (const [i, ch] of [...text].entries()) if (row >= 0 && row < h && x + i >= 0 && x + i < w) letters[Math.floor(row)]![x + i] = { ch, fg, bg: '' }
  }
  const firing = (g.mode === 'play' || g.mode === 'ask') && (g.bot.isHeld || g.bot.fire > 0)

  // The room
  box(0, top * 2, w, 1, '#3b3543'); box(0, h * 2 - 2, w, 2, '#2b2733')
  for (const x of [5, 11]) box(x, top * 2 + 1, 1, h * 2 - top * 2 - 3, '#2b2733')
  for (let y = top * 2 + 3; y < h * 2 - 2; y += 5) box(5, y, 7, 1, '#2b2733')

  // The pile
  const cw = w - LEFT - 1
  for (const [n, b] of g.blocks.entries()) {
    const row = Math.round(b.y), burnt = b.heat / b.hp, isWanted = g.mode === 'ask' && g.ask?.id === b.id && g.clock % 0.3 < 0.15
    const bg = isWanted ? '#a8d8b4' : n % 2 ? '#c9bfd0' : '#bbb0c4'
    box(LEFT, row * 2, cw, b.lines.length * 2, bg)
    for (const [i, t] of b.lines.entries()) if (row + i > top - 1) words(LEFT + 1, row + i, t, '#2a2430')
    if (burnt > 0.04) for (let j = 0; j < b.lines.length * 2; j++) for (let i = 0; i < cw; i++) {
      const k = Math.abs(Math.sin(i * 12.9 + j * 78.2 + n) * 43758.5) % 1, edge = burnt * 1.25 - k
      if (edge > 0) { box(LEFT + i, row * 2 + j, 1, 1, edge > 0.16 ? '#1d1a23' : '#e8752f'); const l = letters[row + (j >> 1)]; if (l && edge > 0.1) l[LEFT + i] = undefined }
    }
  }

  // The robot
  const by = clamp(Math.round(g.bot.y * 2) - 9, top * 2 + 3, h * 2 - 17), kick = firing ? Math.floor(g.clock * 20) % 2 : 0
  const p = (a: number, b: number, bw: number, bh: number, c: string) => box(a - kick, by + b, bw, bh, c)
  const eye = g.hurt > 0 ? '#d3503c' : firing ? '#f9cf6b' : '#bff0dd'
  p(0, 5, 3, 8, '#a14a35'); p(0, 5, 1, 8, '#c26a4b'); p(1, 4, 1, 1, '#d8c9a8'); p(3, 1, 10, 7, '#8fb8b0'); p(3, 1, 10, 1, '#b7d6cd'); p(3, 7, 10, 1, '#5f8781')
  p(5, 3, 7, 3, '#1c2b2c'); p(6, 4, 1, 1, eye); p(10, 4, 1, 1, eye); if (firing || g.hurt > 0) { p(6, 3, 1, 1, eye); p(10, 3, 1, 1, eye) }
  p(7, -1, 1, 2, '#5f8781'); p(7, -2, 1, 1, Math.floor(g.clock * 5) % 2 ? '#ef8a35' : '#8a4a35')
  p(4, 8, 8, 5, '#779f98'); p(6, 9, 2, 2, '#d8c9a8'); p(9, 8, 8, 2, '#55505e'); p(9, 8, 8, 1, '#7a7385'); p(16, 7, 1, 4, '#3c3845'); p(4, 13, 2, 2, '#4d706b'); p(9, 13, 2, 2, '#4d706b')

  if (firing) {
    const y0 = g.bot.y * 2, f = Math.floor(g.clock * 18)
    for (const [c, k] of [['#7d2f27', 3.2], ['#c44d27', 2.5], ['#ef8a35', 1.8], ['#f9cf6b', 1.1], ['#fff3cf', 0.5]] as const) for (let x = 17; x < w; x++) {
      const t = (x - 17) / (w - 17), r = k * Math.min(1, 0.25 + t * 3) * (1 - t * 0.2) * (0.72 + 0.5 * (Math.abs(Math.sin((x >> 1) * 12.9 + f * 7.7 + k) * 43758.5) % 1))
      const at = Math.round(y0 - r), tall = Math.max(1, Math.round(r * 2))
      box(x, at, 1, tall, c)
      for (let j = at >> 1; j <= (at + tall - 1) >> 1; j++) if (k > 1.7 && k < 2 && letters[j]) letters[j]![x] = undefined
    }
  }
  for (const b of g.bits) box(b.x, b.y, 1, 1, b.color)

  // The boss and what he says
  box(0, 0, w, top * 2, '#221f29')
  for (let j = 0; j < top; j++) letters[j]!.fill(undefined)
  let x = 1
  if (top >= 12) {
    const mad = g.boss.mood === 'mad', happy = g.boss.mood === 'happy', type = Math.floor(g.clock * 8) % 2
    const q = (a: number, b: number, bw: number, bh: number, c: string) => box(a, b + 1, bw, bh, c), skin = mad ? '#c9816a' : '#c69a7c', dark = mad ? '#a35f4e' : '#a27a62'
    q(1, 16, 16, 6, '#4b4a5e'); q(6, 15, 6, 2, dark); q(3, 2, 12, 13, skin); q(3, 13, 12, 2, dark); q(3, 2, 2, 11, dark); q(2, 0, 14, 4, '#3a2c2c'); q(2, 0, 3, 8, '#3a2c2c'); q(13, 0, 3, 5, '#3a2c2c')
    q(1, 6, 2, 5, '#77707f'); q(15, 6, 2, 5, '#77707f'); q(5, 7, 3, 2, '#efe6d2'); q(10, 7, 3, 2, '#efe6d2'); q(6, 7, 1, 2, '#231b22'); q(11, 7, 1, 2, '#231b22'); q(5, 9, 3, 1, dark); q(10, 9, 3, 1, dark)
    if (mad) { q(5, 5, 2, 1, '#231b22'); q(7, 6, 1, 1, '#231b22'); q(11, 5, 2, 1, '#231b22'); q(10, 6, 1, 1, '#231b22'); q(6, 11, 6, 2, '#4a1f22'); q(6, 11, 6, 1, '#efe6d2') }
    else if (happy) { q(6, 11, 6, 1, '#4a1f22'); q(5, 10, 1, 1, '#4a1f22'); q(12, 10, 1, 1, '#4a1f22') } else q(7, 12, 4, 1, '#4a1f22')
    q(2, 19 + type, 4, 2, skin); q(12, 20 - type, 4, 2, skin); q(0, 22, 18, 1, '#6b6475')
    x = 20
  }
  const room = w - x - 1, asking = g.mode === 'ask', tall = top >= 12 ? 5 : 2
  words(x, 0, asking ? 'YOU ASK' : 'YOU', asking ? '#f0a45c' : '#8b8296')
  for (const [i, t] of wrap(g.boss.text.slice(0, Math.floor(g.boss.shown)), room, tall).entries()) words(x, 1 + i, t, g.boss.mood === 'mad' ? '#f08a6e' : g.boss.mood === 'happy' ? '#a8d8b4' : '#efe6d2')
  const end = top >= 12 ? 8 : 3, fill = clamp((h - 1 - Math.min(h - 1, ...g.blocks.filter(b => b.isLanded).map(b => b.y))) / (h - 1 - top), 0, 1)
  words(x, end, `${'♥'.repeat(Math.max(0, g.hearts))}${'·'.repeat(3 - Math.max(0, g.hearts))}  ${g.score}  burned ${g.burned.length}`, '#e0705c')
  words(x, end + 1, 'MEMORY ', '#8b8296')
  const bar = Math.max(4, room - 7)
  box(x + 7, (end + 1) * 2, bar, 1, '#3b3543'); box(x + 7, (end + 1) * 2, Math.round(bar * fill), 1, fill > 0.75 ? '#d3503c' : '#8fb8b0')

  if (g.mode === 'ready' || g.mode === 'end') {
    const mid = top + Math.floor((h - top) / 2), panel = (lines: [string, string][]) => {
      const wide = Math.max(...lines.map(l => l[0].length)) + 4, x0 = Math.max(0, Math.floor((w - wide) / 2)), y0 = mid - Math.ceil(lines.length / 2) - 1
      for (let j = y0; j < y0 + lines.length + 2; j++) letters[j]?.fill(undefined, x0, x0 + wide)
      box(x0, y0 * 2, wide, lines.length * 2 + 4, '#2b2733'); box(x0, y0 * 2, wide, 1, '#e8752f')
      for (const [i, [t, c]] of lines.entries()) words(x0 + Math.floor((wide - t.length) / 2), y0 + 1 + i, t, c)
    }
    if (g.mode === 'ready') panel([['CLICK TO START', Math.floor(g.clock * 2) % 2 ? '#f9cf6b' : '#ef8a35'], ['', BG], ['Hold the mouse to fire.', '#efe6d2'], ['Or arrow keys and space.', '#8b8296']])
    else {
      const r = g.result!
      panel([[r.ending.toUpperCase(), r.ending === 'replaced' ? '#d3503c' : '#f9cf6b'], ['', BG], [`${r.score} points`, '#efe6d2'], [`Remembered ${r.kept} of ${r.asked} things`, '#efe6d2'], [`Burned ${r.burned.length} messages`, '#ef8a35'], ['', BG], ...wrap(g.level.roast, Math.min(44, w - 6), 4).map(t => [t, '#c9bfd0'] as [string, string])])
    }
  }
  return letters.map((row, j) => Array.from({ length: w }, (_, i) => {
    const up = px[j * 2]![i]!, down = px[j * 2 + 1]![i]!, l = row[i]
    return l ? { ...l, bg: up } : up === down ? { ch: ' ', fg: up, bg: up } : { ch: '▀', fg: up, bg: down }
  }))
}
/** Neighbouring cells that look alike, joined, so a frame stays small. */
export function runs(row: Cell[]): Cell[] {
  const out: Cell[] = []
  for (const c of row) {
    const last = out.at(-1)
    if (last && last.bg === c.bg && (c.ch === ' ' || last.fg === c.fg || !last.ch.trim())) { if (c.ch !== ' ') last.fg = c.fg; last.ch += c.ch } else out.push({ ...c })
  }
  return out
}
export const aim = (g: Game, row: number) => { g.bot.want = clamp(row + 0.5, topOf(g) + 0.5, g.h - 2) }
export const go = (g: Game) => { if (g.mode === 'ready') { g.mode = 'play'; g.clock = 0 } }
