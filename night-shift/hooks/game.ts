// Night Shift: the rules of a run. It plays alone; nothing here knows about Claude Code or how it is drawn.
import { FOES, HEROES, PLACES, RELICS, WEAPONS } from './content'
import type { Foe, Hero, Relic, Room, Weapon } from './content'

type Body = { id: number; k: Foe; x: number; y: number; hp: number; full: number; born: number; elite?: boolean; act: number; vx: number; vy: number }
type Shot = { id: number; x: number; y: number; vx: number; vy: number }
export type Card = { w?: Weapon; r?: Relic; lv: number }
/** What lasts between runs. */
export type Life = { runs: number; wins: number; hearts: number; best: number; tier: number; edits: number; commits: number; passes: number }
export type Run = {
  r: number; t: number; id: number; h: number; hero: Hero; life: Life; phase: 'fight' | 'cards' | 'doors' | 'over'; at: number; won: boolean; by: string
  room: number; kind: Room; map: Room[][]; path: number[]; place: number; props: { x: number; y: number; k: string }[]; seed: number; toCome: number; began: number
  x: number; y: number; hp: number; max: number; safe: number; guard: boolean; saves: number; kills: number; power: number
  weapons: Partial<Record<Weapon, number>>; cool: Record<string, number>; relics: Relic[]; foes: Body[]; shots: Shot[]; hits: { at: number; id: number; dmg: number }[]
  cards: Card[]; pick: number; extra: number
}
export type Event = { at: number; len: number; svg: string }
export type Track = { k: string; from: number; pts: [number, number][]; size: number; elite?: boolean }
export type Beat = { ticks: number; tracks: Track[]; events: Event[]; views: { at: number; run: Run }[]; saves: Run[] }

export const TICK = 0.1
export const ROOMS = 10
export const TOP = 104
export const LOW = 92 // the map strip under the room
export const NEW_LIFE: Life = { runs: 0, wins: 0, hearts: 0, best: 0, tier: 0, edits: 0, commits: 0, passes: 0 }
const CARDS = 30, CHOSEN = 16, DOORS = 26, RECAP = 75
const BOSSES: Foe[] = ['legacy', 'outage', 'hydra']
export const isBoss = (k: Foe) => BOSSES.includes(k)

export const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const n1 = (n: number) => String(Math.round(n * 10) / 10)
export const secs = (ticks: number) => `${n1(ticks * TICK)}s`
function rnd(s: { r: number }): number {
  s.r = (s.r + 0x6d2b79f5) | 0
  let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = <T,>(s: { r: number }, a: readonly T[]): T => a[Math.floor(rnd(s) * a.length)] as T
const has = (s: Run, r: Relic) => s.relics.includes(r)
const floorY = (s: Run) => s.h - LOW - 24
const heroes = (l: Life) => (Object.keys(HEROES) as Hero[]).filter(h => { const n = HEROES[h].need; return !n || l[n[0]] >= n[1] })

/** A new run: another hero, another map, nothing carried over but what `life` has earned. */
export function newRun(seed: number, life: Life = NEW_LIFE, h = 600): Run {
  const g = { r: seed | 0 }
  rnd(g)
  const hero = pick(g, heroes(life)), H = HEROES[hero]
  const map: Room[][] = Array.from({ length: ROOMS }, (_, i) => {
    if (i === 4 || i === ROOMS - 1) return ['boss']
    if (i === 0) return ['fight']
    const kinds: Room[] = ['fight', pick(g, ['elite', 'loot', 'fight'] as Room[]), pick(g, ['rest', 'elite', 'loot'] as Room[])]
    return kinds.sort(() => rnd(g) - 0.5).slice(0, rnd(g) < 0.45 ? 2 : 3)
  })
  const max = 6 + Math.min(4, life.hearts)
  const s: Run = {
    r: g.r, t: 0, id: 1, h, hero, life: { ...life }, phase: 'fight', at: 0, won: false, by: '', room: 0, kind: 'fight', map, path: [], place: 0, props: [], seed: 0, toCome: 0, began: 0,
    x: 200, y: h / 2, hp: max, max, safe: 0, guard: false, saves: 0, kills: 0, power: 0, weapons: { [H.weapon]: 1 }, cool: {}, relics: [H.relic], foes: [], shots: [], hits: [], cards: [], pick: 0, extra: 0,
  }
  enter(s, 0)
  return s
}
function enter(s: Run, door: number) {
  s.kind = s.map[s.room]![door] ?? 'fight'
  s.path.push(door); s.room++
  s.phase = 'fight'; s.at = s.t; s.began = s.t
  s.place = (s.room <= 5 ? 0 : 2) + (rnd(s) < 0.5 ? 0 : 1)
  s.seed = Math.floor(rnd(s) * 1e6)
  s.foes = []; s.shots = []; s.hits = []; s.cool = {}
  s.guard = has(s, 'types')
  s.x = 200; s.y = floorY(s) - 14
  s.props = []
  for (let i = 0, n = 3 + Math.floor(rnd(s) * 4); i < n * 4 && s.props.length < n; i++) {
    const p = { x: 55 + rnd(s) * 290, y: TOP + 60 + rnd(s) * (floorY(s) - TOP - 120), k: pick(s, ['rack', 'rack', 'desk', 'pot']) }
    if (Math.abs(p.x - 200) > 45 && s.props.every(o => Math.hypot(o.x - p.x, o.y - p.y) > 78)) s.props.push(p)
  }
  s.toCome = s.kind === 'fight' ? 16 + s.room * 4 : s.kind === 'elite' ? 12 + s.room * 3 : 0
  if (s.kind === 'elite') for (let i = 0; i < 2; i++) spawn(s, pick(s, kinds(s)), true)
  if (s.kind === 'boss') spawn(s, BOSSES[(s.seed + s.room) % 3]!)
}
const kinds = (s: Run): Foe[] => (['bug', 'race', 'flaky', 'alert', 'leak', 'conflict'] as Foe[]).slice(0, Math.min(6, 1 + Math.ceil(s.room * 0.8)))
function spawn(s: Run, k: Foe, elite = false, x?: number, y?: number) {
  let px = x ?? 200, py = y ?? TOP + 70
  if (x === undefined && !isBoss(k)) for (let i = 0; i < 8; i++) { px = 28 + rnd(s) * 344; py = TOP + 26 + rnd(s) * (floorY(s) - TOP - 40); if (Math.hypot(px - s.x, py - s.y) > 120) break }
  const hp = FOES[k].hp * (1 + 0.23 * (s.room - 1)) * (1 + 0.22 * s.life.tier) * (elite ? 5 : 1)
  s.foes.push({ id: s.id++, k, x: px, y: py, hp, full: hp, born: s.t, act: s.t + 20 + Math.floor(rnd(s) * 25), vx: 0, vy: 0, ...(elite ? { elite } : {}) })
}

/** Three cards: weapons to add or sharpen, and relics. */
export function deal(s: Run, relicsOnly = false): Card[] {
  const own = Object.keys(s.weapons) as Weapon[]
  const w: Card[] = (Object.keys(WEAPONS) as Weapon[]).filter(k => (s.weapons[k] ?? 0) < 5 && (own.includes(k) || own.length < 3)).map(k => ({ w: k, lv: (s.weapons[k] ?? 0) + 1 }))
  const r: Card[] = (Object.keys(RELICS) as Relic[]).filter(k => !has(s, k)).map(k => ({ r: k, lv: 0 }))
  const mix = (a: Card[]) => a.map(c => ({ c, o: rnd(s) })).sort((p, q) => p.o - q.o).map(o => o.c)
  const a = mix(w), b = mix(r)
  return (relicsOnly ? [...b, ...a] : mix([...a.slice(0, 2), ...b.slice(0, 1), ...a.slice(2), ...b.slice(1)].slice(0, 3))).slice(0, 3)
}
function take(s: Run, c: Card) {
  if (c.w) s.weapons[c.w] = c.lv
  if (c.r) { s.relics.push(c.r); if (c.r === 'debt') { s.max = Math.max(2, s.max - 2); s.hp = Math.min(s.hp, s.max) } }
}
function offer(s: Run, relicsOnly: boolean) {
  s.cards = deal(s, relicsOnly)
  // It likes to sharpen what it has, but not always.
  const want = s.cards.map(c => rnd(s) * (c.w && c.lv > 1 ? 1.6 : 1))
  s.pick = want.indexOf(Math.max(...want))
  s.phase = 'cards'; s.at = s.t
}

/** What real work does to the run. Each returns the words shown for it. */
export const POWERS = {
  edit(s: Run, what = 'File') { s.life.edits++; s.power = Math.min(30, s.power + 1); return `${what} edited: +4% damage` },
  pass(s: Run) {
    s.life.passes++; s.hp = Math.min(s.max, s.hp + 2)
    for (const f of s.foes) { if (f.k === 'conflict') f.k = 'bug'; f.hp -= isBoss(f.k) || f.elite ? f.full * 0.3 : 9999 }
    return 'Tests passed: room swept, +2 health'
  },
  fail(s: Run) { if (s.phase === 'fight') for (let i = 0; i < 4; i++) spawn(s, 'flaky'); return 'Tests failed: flaky tests appear' },
  task(s: Run) { s.extra++; return 'Task done: extra card after this room' },
  commit(s: Run) { s.life.commits++; s.saves = 1; return 'Committed: save point set' },
  merge(s: Run) { s.life.hearts++; s.max++; s.hp = s.max; s.extra++; return 'PR merged: +1 health in every run' },
} satisfies Record<string, (s: Run, what?: string) => string>
export type Power = keyof typeof POWERS

const INK = { line: '#8fc0c0', gold: '#c9ad6d', violet: '#a594cf', green: '#93bb87', red: '#c07a70' }
const ring = (x: number, y: number, a: number, b: number, c: string, i: number, len: number, w = 5) =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${a}" fill="${c}" fill-opacity=".1" stroke="${c}" stroke-width="${w}" opacity=".6"><animate attributeName="r" from="${a}" to="${b}" begin="${secs(i)}" dur="${secs(len)}" fill="freeze"/><animate attributeName="opacity" from=".65" to="0" begin="${secs(i)}" dur="${secs(len)}" fill="freeze"/></circle>`

/** Plays `ticks` on from `start`, keeping what a drawing of them needs. */
export function play(start: Run, ticks: number, note?: string, power?: Power): Beat {
  let s = copy(start)
  const beat: Beat = { ticks, tracks: [], events: [], views: [], saves: [] }
  const live = new Map<string, Track>()
  let seen = '', numbers = 0, i = 0, burst = power === 'pass' || power === 'merge'
  const fx = (len: number, svg: string) => beat.events.push({ at: i, len, svg })
  const say = (text: string, y = 0, len = 34) => fx(len, `<g transform="translate(200 ${y || floorY(s) + 4})"><rect x="${-text.length * 3.7 - 10}" y="-14" width="${text.length * 7.4 + 20}" height="21" fill="#0b0d11" opacity=".8"/><text class="say">${text}</text></g>`)
  const rise = (x: number, y: number, text: string, cls: string) => fx(8, `<text class="${cls}" x="${n1(x)}" y="${n1(y)}">${text}<animate attributeName="y" from="${n1(y)}" to="${n1(y - 16)}" begin="${secs(i)}" dur=".8s" fill="freeze"/></text>`)
  const hurt = (f: Body, base: number) => {
    if (f.k === 'flaky' && Math.floor((s.t + f.id * 7) / 14) % 3 === 0) return
    let d = base * (1 + 0.04 * s.power) * (has(s, 'debt') ? 1.45 : 1) * (has(s, 'cache') && s.t - s.began < 50 ? 2 : 1) * (has(s, 'logs') && (f.elite || isBoss(f.k)) ? 1.35 : 1)
    const crit = has(s, 'eye') && rnd(s) < 1 / 6
    if (crit) d *= 3
    f.hp -= d
    if ((crit || d > 24) && numbers++ < 26) rise(f.x, f.y - FOES[f.k].size / 2, String(Math.round(d)), crit ? 'crit' : 'dmg')
  }
  if (note) say(note)

  for (; i <= ticks; i++) {
    if (i % 5 === 0) beat.saves.push(copy(s))
    const put = (key: string, k: string, x: number, y: number, size: number, elite?: boolean) => {
      const old = live.get(key)
      if (old && old.from + old.pts.length === i) old.pts.push([x, y])
      else { const t: Track = { k, from: i, pts: [[x, y]], size, ...(elite ? { elite } : {}) }; live.set(key, t); beat.tracks.push(t) }
    }
    const tag = `${s.life.runs}.${s.room}.`
    if (s.phase !== 'over') put(`${tag}hero`, 'hero', s.x, s.y, 34)
    for (const f of s.foes) put(tag + f.id, f.k, f.x, f.y, FOES[f.k].size * (f.elite ? 1.6 : 1), f.elite)
    for (const b of s.shots) put(`${tag}s${b.id}`, 'shot', b.x, b.y, 9)
    const boss = s.foes.find(f => isBoss(f.k))
    const now = [s.life.runs, s.room, s.phase, s.phase === 'cards' && s.t - s.at >= CHOSEN, s.at, s.hp, s.max, s.saves, s.power, JSON.stringify(s.weapons), s.relics.length, boss ? Math.ceil((boss.hp / boss.full) * 24) : 0, Math.ceil((s.toCome + s.foes.length) / 3)].join()
    if (now !== seen) { seen = now; beat.views.push({ at: i, run: { ...s, foes: s.foes.filter(f => isBoss(f.k)), props: s.props, shots: [], hits: [], cool: {}, toCome: s.toCome + s.foes.length } }) }
    if (i === ticks) break
    s.t++

    if (s.phase === 'over') {
      if (s.t - s.at > RECAP) s = newRun(Math.floor(rnd(s) * 2 ** 31), s.life, s.h)
      continue
    }
    if (s.phase === 'cards') {
      if (s.t - s.at < CARDS) continue
      const got = s.cards[s.pick]
      if (got) take(s, got)
      if (s.extra > 0) { s.extra--; offer(s, false); continue }
      if (s.room === ROOMS) { finish(s, true); continue }
      s.phase = 'doors'; s.at = s.t
      const doors = s.map[s.room]!
      // Hurt, it looks for rest; healthy, it looks for trouble.
      const want = doors.map(d => rnd(s) + (d === 'rest' ? (s.hp < s.max * 0.5 ? 2 : -0.6) : d === 'loot' ? 0.5 : d === 'elite' ? (s.hp > s.max * 0.7 ? 0.4 : -1) : 0))
      s.pick = want.indexOf(Math.max(...want))
      continue
    }
    if (s.phase === 'doors') {
      const n = s.map[s.room]!.length, tx = doorX(s.pick, n), ty = TOP - 2, d = Math.hypot(tx - s.x, ty - s.y)
      if (s.t - s.at > 8 && d > 6) { const v = Math.max(9, d / 8); s.x += ((tx - s.x) / d) * v; s.y += ((ty - s.y) / d) * v }
      if (s.t - s.at > DOORS && d <= 12) enter(s, s.pick)
      continue
    }

    // ---- the fight
    const age = s.t - s.began
    if (s.toCome > 0 && age > 6 && s.t % 4 === 0 && s.foes.length < 26 + s.room) {
      const pack = Math.min(s.toCome, 2 + Math.floor(s.room / 3))
      for (let k = 0; k < pack; k++) spawn(s, rnd(s) < 0.5 ? 'bug' : pick(s, kinds(s)))
      s.toCome -= pack
      for (const f of s.foes.slice(-pack)) fx(5, ring(f.x, f.y, 3, 17, INK.violet, i, 5, 3))
    }
    let fx0 = (200 - s.x) * 0.003, fy0 = ((TOP + floorY(s)) / 2 + 10 - s.y) * 0.004
    const nearest = s.foes.reduce<Body | null>((a, f) => (!a || Math.hypot(f.x - s.x, f.y - s.y) < Math.hypot(a.x - s.x, a.y - s.y) ? f : a), null)
    if (nearest) { const dx = nearest.x - s.x, dy = nearest.y - s.y, d = Math.hypot(dx, dy); if (d > 125) { fx0 = (dx / d) * 0.7; fy0 = (dy / d) * 0.7 } }
    for (const f of s.foes) {
      if (s.t - f.born < 6) continue
      const F = FOES[f.k], dx = s.x - f.x, dy = s.y - f.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d
      let v = F.speed * (f.elite ? 0.85 : 1)
      if (f.k === 'race' || f.k === 'outage') {
        // Waits, marks its line, then dashes down it.
        const wait = f.k === 'race' ? 24 : 34
        if (s.t === f.act) { f.vx = ux * 11; f.vy = uy * 11; fx(6, `<path d="M${n1(f.x)} ${n1(f.y)}l${n1(ux * 120)} ${n1(uy * 120)}" stroke="${INK.gold}" stroke-width="${f.k === 'race' ? 5 : 16}" opacity=".28"/>`) }
        if (s.t > f.act + 5 && s.t < f.act + 15) { f.x += f.vx; f.y += f.vy; v = 0 } else if (s.t >= f.act && s.t <= f.act + 5) v = 0
        if (s.t >= f.act + 15) f.act = s.t + wait
      } else if (f.k === 'alert') {
        if (d < 130) v = -v
        if (s.t >= f.act) { f.act = s.t + 28; s.shots.push({ id: s.id++, x: f.x, y: f.y, vx: ux * 5, vy: uy * 5 }) }
      } else if (f.k === 'legacy' && s.t >= f.act) {
        f.act = s.t + 32
        for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283 + s.t; s.shots.push({ id: s.id++, x: f.x, y: f.y, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4 }) }
        for (let k = 0; k < 3; k++) spawn(s, 'bug', false, f.x + k * 16 - 16, f.y + 34)
      } else if (f.k === 'hydra' && s.t >= f.act) {
        f.act = s.t + (f.hp < f.full / 2 ? 22 : 34)
        spawn(s, 'conflict', false, f.x - 30, f.y + 20); spawn(s, 'leak', false, f.x + 30, f.y + 20)
        for (const k of [-0.3, 0, 0.3]) s.shots.push({ id: s.id++, x: f.x, y: f.y, vx: (ux * Math.cos(k) - uy * Math.sin(k)) * 5, vy: (ux * Math.sin(k) + uy * Math.cos(k)) * 5 })
      }
      if (d > 8) { f.x += ux * v; f.y += uy * v }
      for (const o of s.foes) {
        if (o.id <= f.id) continue
        const ox = f.x - o.x, oy = f.y - o.y, gap = Math.abs(ox) + Math.abs(oy), room = F.r + FOES[o.k].r
        if (gap < room) { const p = ((room - gap) / room) * 2, px = ox >= 0 ? p : -p, py = oy >= 0 ? p : -p; if (!isBoss(f.k)) { f.x += px; f.y += py } if (!isBoss(o.k)) { o.x -= px; o.y -= py } }
      }
      bump(s, f, F.r)
      if (d < 135) { fx0 += (dx / d) * (22 / d); fy0 += (dy / d) * (22 / d) }
      if (d < F.r * (f.elite ? 1.4 : 1) + 9) struck(f)
    }
    for (const b of s.shots) {
      b.x += b.vx; b.y += b.vy
      const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy) || 1
      if (d < 60) { fx0 += (-b.vy / 5) * Math.sign(dx * -b.vy + dy * b.vx) * 0.5; fy0 += (b.vx / 5) * Math.sign(dx * -b.vy + dy * b.vx) * 0.5 }
      if (d < 12) { struck(null); b.x = -99 }
    }
    s.shots = s.shots.filter(b => b.x > 14 && b.x < 386 && b.y > TOP && b.y < floorY(s) + 8)
    if (s.phase !== 'fight') continue
    const pull = Math.hypot(fx0, fy0)
    if (pull > 0.12) { const v = Math.min(5.2, pull * 5); s.x += (fx0 / pull) * v; s.y += (fy0 / pull) * v }
    bump(s, s, 9)

    attack()
    if (has(s, 'cron') && age % 80 === 79) { fx(7, ring(s.x, s.y, 20, 330, INK.gold, i, 7)); for (const f of s.foes) hurt(f, 14 + s.room * 2) }
    for (const h of s.hits) if (h.at <= s.t) { const f = s.foes.find(o => o.id === h.id); if (f) hurt(f, h.dmg) }
    s.hits = s.hits.filter(h => h.at > s.t)
    if (burst) { burst = false; fx(9, ring(s.x, s.y, 20, 420, INK.green, i, 9, 9)) }

    // ---- what fell
    for (let again = true; again;) {
      const fell = s.foes.filter(f => f.hp <= 0)
      again = fell.length > 0 && has(s, 'chain')
      s.foes = s.foes.filter(f => f.hp > 0)
      for (const f of fell) {
        s.kills++
        const z = FOES[f.k].size * (f.elite ? 1.6 : 1)
        fx(4, `<use href="#poof" x="${n1(f.x - z / 2)}" y="${n1(f.y - z / 2)}" width="${n1(z)}" height="${n1(z)}"/>`)
        if (has(s, 'gc') && s.kills % 18 === 0 && s.hp < s.max) { s.hp++; rise(s.x, s.y - 22, '+1', 'heal') }
        if (f.k === 'conflict') { spawn(s, 'bug', false, f.x - 10, f.y); spawn(s, 'bug', false, f.x + 10, f.y) }
        if (has(s, 'chain')) { fx(4, ring(f.x, f.y, 5, 36, INK.red, i, 4, 3)); for (const o of s.foes) if (Math.hypot(o.x - f.x, o.y - f.y) < 40) hurt(o, 6 + s.room) }
        if (isBoss(f.k)) { fx(9, ring(f.x, f.y, 20, 380, INK.gold, i, 9, 10)); for (const o of s.foes) o.hp = 0; s.shots = [] }
      }
    }
    if (!s.foes.length && s.toCome <= 0 && age > 12) clear()
  }
  return beat

  function struck(f: Body | null) {
    if (s.t < s.safe || s.phase !== 'fight') return
    s.safe = s.t + 12
    if (has(s, 'phones') && rnd(s) < 0.2) return rise(s.x, s.y - 20, 'Dodged', 'heal')
    if (s.guard) { s.guard = false; return rise(s.x, s.y - 20, 'Blocked', 'heal') }
    s.hp -= f && (f.elite || isBoss(f.k)) && s.room > 5 ? 2 : 1
    fx(4, `<circle cx="${n1(s.x)}" cy="${n1(s.y)}" r="24" fill="${INK.red}" opacity=".32"/>`)
    for (const o of s.foes) { const ax = o.x - s.x, ay = o.y - s.y, l = Math.hypot(ax, ay) || 1; if (l < 70 && !isBoss(o.k)) { o.x += (ax / l) * 26; o.y += (ay / l) * 26 } }
    if (s.hp > 0) return
    const revive = s.saves > 0 ? 'Back to your last commit' : has(s, 'backup') ? 'Restored from backup' : ''
    if (!revive) { s.hp = 0; s.by = f ? FOES[f.k].name : 'an alert'; return finish(s, false) }
    s.hp = s.saves > 0 ? s.max : Math.ceil(s.max / 2)
    if (s.saves > 0) s.saves = 0; else s.relics = s.relics.filter(r => r !== 'backup')
    s.safe = s.t + 35
    say(revive); fx(9, ring(s.x, s.y, 10, 260, INK.line, i, 9, 8))
    for (const o of s.foes) if (!isBoss(o.k)) o.hp -= 60
  }
  function clear() {
    if (s.kind === 'rest') { s.hp = Math.min(s.max, s.hp + Math.ceil(s.max * 0.6)); rise(s.x, s.y - 24, 'Rested', 'heal') }
    if (s.kind === 'boss') { s.max++; s.hp = Math.min(s.max, s.hp + 4) }
    if (has(s, 'plant')) s.hp = Math.min(s.max, s.hp + 1)
    s.shots = []
    offer(s, s.kind !== 'fight')
  }
  function attack() {
    const reach = has(s, 'monitor') ? 1.25 : 1
    const near = s.foes.filter(f => s.t - f.born > 5).map(f => ({ f, d: Math.hypot(f.x - s.x, f.y - s.y) })).filter(o => o.d < 210 * reach).sort((a, b) => a.d - b.d)
    if (!near.length) return
    for (const w of Object.keys(s.weapons) as Weapon[]) {
      const L = s.weapons[w]!, more = has(s, 'keyboard') ? 1 : 0
      if (w === 'lint') { for (const { f, d } of near) if (Math.abs(d - (30 + L * 5) * reach) < 9 + FOES[f.k].r && s.t % 2 === 0) hurt(f, 1.7 + 1.1 * L); continue }
      if ((s.cool[w] ?? 0) > s.t) continue
      const every = { tests: 9 - L * 0.7, grep: 24 - 2 * L, refactor: 28 - 2.5 * L, hotfix: 20 - 2 * L, duck: 22 - 2 * L }[w]
      s.cool[w] = s.t + Math.max(2, Math.round(every * (has(s, 'coffee') ? 0.8 : 1)))
      if (has(s, 'fork') && rnd(s) < 0.25) s.cool[w] = s.t + 2
      if (w === 'tests') near.slice(0, 1 + Math.floor(L / 2) + more).forEach(({ f, d }) => {
        const fly = clamp(Math.round(d / 50), 1, 4)
        s.hits.push({ at: s.t + fly, id: f.id, dmg: 7 + 2.4 * L })
        fx(fly, `<use href="#i-tests" width="13" height="13" x="-6.5" y="-6.5"><animateTransform attributeName="transform" type="translate" from="${n1(s.x)} ${n1(s.y)}" to="${n1(f.x)} ${n1(f.y)}" begin="${secs(i)}" dur="${secs(fly)}" fill="freeze"/></use>`)
      })
      else if (w === 'grep') {
        const t = near[Math.floor(rnd(s) * Math.min(4, near.length))]!, a = Math.atan2(t.f.y - s.y, t.f.x - s.x), wide = 7 + L * 2
        for (const f of s.foes) { const px = f.x - s.x, py = f.y - s.y, along = px * Math.cos(a) + py * Math.sin(a); if (along > 0 && Math.abs(-px * Math.sin(a) + py * Math.cos(a)) < wide + FOES[f.k].r * 0.6) hurt(f, 13 + 6 * L) }
        fx(4, `<g transform="translate(${n1(s.x)} ${n1(s.y)}) rotate(${n1((a * 180) / Math.PI)})"><rect x="14" y="${-wide}" width="420" height="${wide * 2}" fill="${INK.line}" opacity=".22"/><rect x="14" y="-2" width="420" height="4" fill="#cfe3df" opacity=".7"/></g>`)
      } else if (w === 'refactor') {
        const r = (50 + 10 * L) * reach
        for (const { f, d } of near) if (d < r + FOES[f.k].r) { hurt(f, 9 + 4.5 * L); if (!isBoss(f.k)) { f.x += ((f.x - s.x) / (d || 1)) * 16; f.y += ((f.y - s.y) / (d || 1)) * 16 } }
        fx(6, ring(s.x, s.y, 14, Math.round(r), INK.violet, i, 6, 6))
      } else if (w === 'hotfix') for (let k = 0; k < 1 + Math.ceil(L / 2) + more; k++) {
        const { f } = pick(s, near)
        hurt(f, 13 + 5 * L)
        const bolt = `M${n1(f.x + 12)} ${n1(f.y - 130)}L${n1(f.x - 9)} ${n1(f.y - 66)}L${n1(f.x + 7)} ${n1(f.y - 58)}L${n1(f.x)} ${n1(f.y)}`
        fx(3, `<path d="${bolt}" fill="none" stroke="${INK.gold}" stroke-width="7" opacity=".3"/><path d="${bolt}" fill="none" stroke="#e8dcae" stroke-width="2.5" opacity=".9"/><ellipse cx="${n1(f.x)}" cy="${n1(f.y + 8)}" rx="16" ry="7" fill="${INK.gold}" opacity=".35"/>`)
      }
      else if (w === 'duck') {
        const { f } = pick(s, near.slice(0, 5)), l = Math.hypot(f.x - s.x, f.y - s.y) || 1, R = 150 * reach, tx = s.x + ((f.x - s.x) / l) * R, ty = s.y + ((f.y - s.y) / l) * R
        for (const o of s.foes) { const u = clamp(((o.x - s.x) * (tx - s.x) + (o.y - s.y) * (ty - s.y)) / (R * R), 0, 1); if (Math.hypot(o.x - s.x - (tx - s.x) * u, o.y - s.y - (ty - s.y) * u) < 14 + FOES[o.k].r) hurt(o, 14 + 6 * L) }
        fx(9, `<use href="#i-duck" width="22" height="22" x="-11" y="-11"><animateTransform attributeName="transform" type="translate" values="${n1(s.x)} ${n1(s.y)};${n1(tx)} ${n1(ty)};${n1(s.x)} ${n1(s.y)}" begin="${secs(i)}" dur=".9s" fill="freeze"/></use>`)
      }
    }
  }
}
function finish(s: Run, won: boolean) {
  s.phase = 'over'; s.at = s.t; s.won = won; s.foes = []; s.shots = []
  s.life.runs++
  s.life.best = Math.max(s.life.best, s.room)
  if (won) { s.life.wins++; s.life.tier++ }
}
/** Keeps a body inside the walls and out of the furniture. */
function bump(s: Run, b: { x: number; y: number }, r: number) {
  for (const p of s.props) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1, room = 17 + r * 0.7; if (d < room) { b.x += (dx / d) * (room - d) - (dy / d) * 1.2; b.y += (dy / d) * (room - d) + (dx / d) * 1.2 } }
  b.x = clamp(b.x, 20 + r, 380 - r); b.y = clamp(b.y, TOP + 8 + r, floorY(s) - r)
}
export const doorX = (i: number, n: number) => 200 + (i - (n - 1) / 2) * 108
export const placeOf = (s: Run) => PLACES[s.place]!
