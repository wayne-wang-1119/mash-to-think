// Night Shift: the game itself. It plays alone; nothing here knows about Claude Code.
// The fight is worked out a few seconds ahead, then drawn as one animated picture.

export type FoeKind = 'bug' | 'flaky' | 'leak' | 'conflict' | 'legacy'
export type Weapon = 'lint' | 'grep' | 'tests' | 'refactor' | 'hotfix' | 'duck'
type Foe = { id: number; k: FoeKind; x: number; y: number; hp: number; born: number }
export type Run = {
  r: number; n: number; t: number; id: number; hall: number; mood: string
  x: number; y: number; hp: number; max: number; hurt: number; dead: number
  xp: number; lv: number; kills: number; weapons: Partial<Record<Weapon, number>>; cool: Partial<Record<Weapon, number>>
  foes: Foe[]; hits: { at: number; id: number; dmg: number }[]; mix: FoeKind[]; best: number; perks: number
}
type Fx = { a: number; b: number; svg: string }
type Track = { k: string; from: number; pts: [number, number][]; size: number }
export type Beat = { tracks: Track[]; fx: Fx[]; huds: { at: number; run: Run }[]; saves: Run[]; ticks: number; hall: number }

export const TICK = 0.1
const WAVE = 140 // ticks in a wave
export const WEAPONS: Record<Weapon, string> = {
  lint: 'Linter', grep: 'Grep', tests: 'Unit tests', refactor: 'Refactor', hotfix: 'Hotfix', duck: 'Rubber duck',
}
const FOES: Record<FoeKind, { hp: number; speed: number; size: number }> = {
  bug: { hp: 7, speed: 2.5, size: 20 }, flaky: { hp: 8, speed: 2.1, size: 20 }, leak: { hp: 18, speed: 1.2, size: 24 },
  conflict: { hp: 13, speed: 1.8, size: 24 }, legacy: { hp: 190, speed: 0.8, size: 46 },
}
const HALLS = [['#14171c', '#1d232b'], ['#17161d', '#22202c'], ['#141a19', '#1c2624'], ['#1a1716', '#272220']] as const
const MOODS = ['Quiet night', 'Swarm', 'Heavy night', 'On call'] as const

function rnd(s: Run): number {
  s.r = (s.r + 0x6d2b79f5) | 0
  let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = <T,>(s: Run, a: readonly T[]): T => a[Math.floor(rnd(s) * a.length)] as T
export const waveOf = (s: Run) => 1 + Math.floor(s.t / WAVE)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** A fresh night: its own hall, mood, first weapon and mix of enemies. */
export function newRun(seed: number, n = 1, best = 0, perks = 0): Run {
  const s: Run = {
    r: seed | 0, n, t: 0, id: 1, hall: 0, mood: '', x: 0, y: 6, hp: 0, max: 5 + Math.min(perks, 5), hurt: 0, dead: 0, xp: 0, lv: 1,
    kills: 0, weapons: {}, cool: {}, foes: [], hits: [], mix: [], best, perks,
  }
  s.hp = s.max
  s.hall = Math.floor(rnd(s) * HALLS.length)
  s.mood = pick(s, MOODS)
  s.weapons[pick(s, Object.keys(WEAPONS) as Weapon[])] = 2
  s.mix = (['flaky', 'leak', 'conflict'] as FoeKind[]).sort(() => rnd(s) - 0.5)
  return s
}

/** One random upgrade: a new weapon, a better one, or a heart. Returns what it was. */
export function upgrade(s: Run): string {
  const have = Object.keys(s.weapons) as Weapon[]
  const all = Object.keys(WEAPONS) as Weapon[]
  const open = [...have.filter(w => (s.weapons[w] ?? 0) < 5), ...(have.length < 4 ? all.filter(w => !have.includes(w)) : [])]
  if (!open.length || (s.hp < s.max && rnd(s) < 0.12)) { s.hp = Math.min(s.max, s.hp + 2); return '+2 health' }
  const w = pick(s, open)
  s.weapons[w] = (s.weapons[w] ?? 0) + 1
  return s.weapons[w] === 1 ? `New: ${WEAPONS[w]}` : `${WEAPONS[w]} ${s.weapons[w]}`
}
const need = (s: Run) => 10 + s.lv * 7

function spawn(s: Run, k: FoeKind, x?: number, y?: number) {
  const side = rnd(s)
  const at: [number, number] = side < 0.42 ? [-375, rnd(s) * 110 - 50] : side < 0.84 ? [375, rnd(s) * 110 - 50] : [rnd(s) * 560 - 280, side < 0.92 ? -82 : 82]
  const tough = (s.mood === 'Heavy night' ? 1.35 : s.mood === 'Swarm' ? 0.7 : 1) * (1 + 0.22 * (waveOf(s) - 1))
  s.foes.push({ id: s.id++, k, x: x ?? at[0], y: y ?? at[1], hp: FOES[k].hp * tough, born: s.t })
}
const canHit = (s: Run, f: Foe) => f.k !== 'flaky' || Math.floor((s.t + f.id * 7) / 14) % 3 !== 0

/** Takes out everyone on the floor; legacy code only loses `dent`. */
const sweep = (s: Run, dent: number) => { for (const f of s.foes) { f.hp -= f.k === 'legacy' ? dent : 999; if (f.k === 'conflict') f.k = 'bug' } }

/** Things real work does to the fight. Each returns the words shown for it. */
export const POWERS = {
  edit(s: Run) { s.xp += 7; return 'File edited: +XP' },
  pass(s: Run) {
    sweep(s, 90)
    s.hp = Math.min(s.max, s.hp + 1)
    return 'Tests passed: screen cleared'
  },
  fail(s: Run) { for (let i = 0; i < 5; i++) spawn(s, 'flaky'); return 'Tests failed: flaky tests incoming' },
  task(s: Run) { return `Task done: ${upgrade(s)}` },
  commit(s: Run) { s.hp = s.max; return 'Committed: full health' },
  merge(s: Run) { s.perks++; s.max = Math.min(10, s.max + 1); s.hp = s.max; sweep(s, 999); return `PR merged: +1 heart for good, ${upgrade(s)}` },
} satisfies Record<string, (s: Run) => string>
export type Power = keyof typeof POWERS

const f1 = (n: number) => String(Math.round(n * 10) / 10)
const INK = { line: '#6f8f92', warm: '#9a8a63', pale: '#a7a596', rose: '#8f5f5f', mauve: '#766b92' }

/** Plays `ticks` on from `start`, keeping what a drawing of them needs. */
export function play(start: Run, ticks: number, note?: string, power?: Power): Beat {
  let s: Run = copy(start)
  const live = new Map<string, Track>()
  const beat: Beat = { tracks: [], fx: [], huds: [], saves: [], ticks, hall: s.hall }
  const fx = (a: number, len: number, svg: string) => beat.fx.push({ a: a * TICK, b: (a + len) * TICK, svg })
  const words = (a: number, text: string, y = 58, len = 32) => fx(a, len, `<text x="0" y="${y}" class="say">${text}</text>`)
  let seen = ''

  if (note) words(0, note)
  if (power === 'pass' || power === 'merge') fx(0, 9, ring(s.x, s.y, 20, 340, INK.line, 9))

  for (let i = 0; i <= ticks; i++) {
    if (i % 5 === 0) beat.saves.push(copy(s))
    // -- record
    const put = (key: string, k: string, x: number, y: number, size: number) => {
      const old = live.get(key)
      if (old) old.pts.push([x, y])
      else { const t: Track = { k, from: i, pts: [[x, y]], size }; live.set(key, t); beat.tracks.push(t) }
    }
    if (!s.dead) put(`hero${s.n}`, 'hero', s.x, s.y, 26)
    for (const f of s.foes) put(`${s.n}.${f.id}`, f.k === 'flaky' && !canHit(s, f) ? 'ghost' : f.k, f.x, f.y, FOES[f.k].size)
    const hud = [s.n, waveOf(s), s.hp, s.max, s.lv, Math.floor(s.xp / 3), JSON.stringify(s.weapons)].join()
    if (hud !== seen) { seen = hud; beat.huds.push({ at: i * TICK, run: { ...s, foes: [], hits: [] } }) }
    if (i === ticks) break
    s.t++

    // -- between nights
    if (s.dead) {
      if (++s.dead > 28) {
        s = newRun(Math.floor(rnd(s) * 2 ** 31), s.n + 1, Math.max(s.best, waveOf(s)), s.perks)
        words(i + 1, `Night ${s.n}: ${s.mood}`)
      }
      continue
    }

    // -- enemies
    const wave = waveOf(s), every = Math.max(3, Math.round((s.mood === 'Swarm' ? 9 : 13) - wave * 0.7))
    if (s.t % WAVE === 1 && wave > 1) {
      words(i, wave % 5 === 0 ? `Wave ${wave}: legacy code` : `Wave ${wave}`, -34, 20)
      if (wave % 5 === 0) spawn(s, 'legacy')
    }
    if (s.t % every === 0 && s.foes.length < 46) {
      const kinds = s.mix.slice(0, clamp(Math.floor(wave / 2) + (s.mood === 'On call' ? 1 : 0), 0, 3))
      for (let k = 0; k <= Math.floor(wave / 6); k++) spawn(s, kinds.length && rnd(s) < 0.45 ? pick(s, kinds) : 'bug')
    }
    let fleeX = -s.x * 0.004, fleeY = (6 - s.y) * 0.02
    for (const f of s.foes) {
      const dx = s.x - f.x, dy = s.y - f.y, d = Math.hypot(dx, dy) || 1
      const pace = FOES[f.k].speed * (d < 10 ? 0 : 1)
      f.x += (dx / d) * pace; f.y += (dy / d) * pace
      for (const o of s.foes) {
        if (o.id <= f.id) continue
        const ox = f.x - o.x, oy = f.y - o.y, gap = Math.abs(ox) + Math.abs(oy), room = f.k === 'legacy' || o.k === 'legacy' ? 26 : 16
        if (gap < room) { const p = (room - gap) / room; const sx = ox >= 0 ? p : -p, sy = oy >= 0 ? p : -p; f.x += sx; f.y += sy; o.x -= sx; o.y -= sy }
      }
      if (d < 120) { fleeX += (dx / d) * (16 / d); fleeY += (dy / d) * (16 / d) }
      if (d < (f.k === 'legacy' ? 27 : 15) && s.t > s.hurt) {
        s.hp -= 1; s.hurt = s.t + 16
        fx(i, 6, `<circle cx="${f1(s.x)}" cy="${f1(s.y)}" r="17" fill="${INK.rose}" opacity=".35"/>`)
        for (const o of s.foes) { const ax = o.x - s.x, ay = o.y - s.y, l = Math.hypot(ax, ay) || 1; if (l < 60 && o.k !== 'legacy') { o.x += (ax / l) * 26; o.y += (ay / l) * 14 } }
      }
    }
    const flee = Math.hypot(fleeX, fleeY)
    if (flee > 0.15) { const v = Math.min(3, flee * 3); s.x = clamp(s.x + (fleeX / flee) * v, -110, 110); s.y = clamp(s.y + (fleeY / flee) * v, -26, 36) }

    // -- weapons
    const near = s.foes.filter(f => canHit(s, f)).map(f => ({ f, d: Math.hypot(f.x - s.x, f.y - s.y) })).filter(o => o.d < 230).sort((a, b) => a.d - b.d)
    for (const w of Object.keys(s.weapons) as Weapon[]) {
      const L = s.weapons[w] ?? 1
      if (w === 'lint') {
        for (const { f, d } of near) if (Math.abs(d - (26 + L * 4)) < 13) f.hp -= 0.45 + 0.28 * L
        continue
      }
      if ((s.cool[w] ?? 0) > s.t || !near.length) continue
      if (w === 'tests') {
        s.cool[w] = s.t + 11 - L
        near.slice(0, L >= 4 ? 3 : L >= 2 ? 2 : 1).forEach(({ f, d }) => {
          const fly = clamp(Math.round(d / 45), 1, 4)
          s.hits.push({ at: s.t + fly, id: f.id, dmg: 4 + 1.6 * L })
          fx(i, fly, `<use href="#shot" width="9" height="9" x="-4.5" y="-4.5"><animateTransform attributeName="transform" type="translate" from="${f1(s.x)} ${f1(s.y)}" to="${f1(f.x)} ${f1(f.y)}" begin="${f1(i * TICK)}s" dur="${f1(fly * TICK)}s" fill="freeze"/></use>`)
        })
      } else if (w === 'grep') {
        s.cool[w] = s.t + 30 - 3 * L
        const dir = near.reduce((a, o) => a + Math.sign(o.f.x - s.x), 0) >= 0 ? 1 : -1
        for (const f of s.foes) if (canHit(s, f) && (f.x - s.x) * dir > 0 && Math.abs(f.y - s.y) < 11 + L * 2) f.hp -= 9 + 5 * L
        fx(i, 5, `<rect x="${f1(dir > 0 ? s.x + 12 : s.x - 412)}" y="${f1(s.y - 2 - L)}" width="400" height="${4 + 2 * L}" fill="${INK.line}" opacity=".4"/>`)
      } else if (w === 'refactor') {
        s.cool[w] = s.t + 36 - 4 * L
        const reach = 44 + 9 * L
        for (const { f, d } of near) if (d < reach) { f.hp -= 5 + 3.4 * L; if (f.k !== 'legacy') { f.x += ((f.x - s.x) / (d || 1)) * 15; f.y += ((f.y - s.y) / (d || 1)) * 8 } }
        fx(i, 6, ring(s.x, s.y, 14, reach, INK.mauve, 6, i))
      } else if (w === 'hotfix') {
        s.cool[w] = s.t + 25 - 3 * L
        for (let k = 0; k < Math.ceil(L / 2) + 1; k++) {
          const { f } = pick(s, near)
          f.hp -= 9 + 4 * L
          fx(i, 4, `<path d="M${f1(f.x + 7)} -80L${f1(f.x - 5)} ${f1(f.y - 34)}L${f1(f.x + 5)} ${f1(f.y - 28)}L${f1(f.x)} ${f1(f.y)}" fill="none" stroke="${INK.warm}" stroke-width="3" opacity=".6"/>`)
        }
      } else if (w === 'duck') {
        s.cool[w] = s.t + 28 - 3 * L
        const { f } = near[Math.min(near.length - 1, 1)]!
        const l = Math.hypot(f.x - s.x, f.y - s.y) || 1, tx = s.x + ((f.x - s.x) / l) * 150, ty = s.y + ((f.y - s.y) / l) * 150
        for (const o of s.foes) {
          const u = clamp(((o.x - s.x) * (tx - s.x) + (o.y - s.y) * (ty - s.y)) / 22500, 0, 1)
          if (canHit(s, o) && Math.hypot(o.x - s.x - (tx - s.x) * u, o.y - s.y - (ty - s.y) * u) < 17) o.hp -= 8 + 5 * L
        }
        fx(i, 10, `<use href="#duck" width="16" height="16" x="-8" y="-8"><animateTransform attributeName="transform" type="translate" values="${f1(s.x)} ${f1(s.y)};${f1(tx)} ${f1(ty)};${f1(s.x)} ${f1(s.y)}" begin="${f1(i * TICK)}s" dur="1s" fill="freeze"/></use>`)
      }
    }
    for (const h of s.hits) if (h.at <= s.t) { const f = s.foes.find(o => o.id === h.id); if (f) f.hp -= h.dmg }
    s.hits = s.hits.filter(h => h.at > s.t)

    // -- what fell
    const fell = s.foes.filter(f => f.hp <= 0)
    if (fell.length) {
      s.foes = s.foes.filter(f => f.hp > 0)
      for (const f of fell) {
        s.kills++; s.xp += f.k === 'legacy' ? 25 : 1
        fx(i, 4, `<use href="#poof" width="18" height="18" x="${f1(f.x - 9)}" y="${f1(f.y - 9)}"/>`)
        if (f.k === 'conflict') { spawn(s, 'bug', f.x - 9, f.y); spawn(s, 'bug', f.x + 9, f.y) }
      }
    }
    if (s.xp >= need(s)) { s.xp -= need(s); s.lv++; const what = upgrade(s); fx(i, 16, `<text x="${f1(s.x)}" y="${f1(s.y - 20)}" class="up">${what}</text>`) }
    if (s.hp <= 0) { s.dead = 1; s.hp = 0; words(i, `Night over at wave ${wave}`, 0, 26); s.foes = s.foes.slice(0, 20) }
  }
  return beat
}
function ring(x: number, y: number, r0: number, r1: number, c: string, len: number, at = 0) {
  const b = f1(at * TICK), d = f1(len * TICK)
  return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r0}" fill="none" stroke="${c}" stroke-width="4" opacity=".5"><animate attributeName="r" from="${r0}" to="${r1}" begin="${b}s" dur="${d}s" fill="freeze"/><animate attributeName="opacity" from=".5" to="0" begin="${b}s" dur="${d}s" fill="freeze"/></circle>`
}
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

// ---------------------------------------------------------------- drawing
const C: Record<string, string> = {
  k: '#0d0f13', h: '#4d6f73', H: '#3a5558', f: '#a08a74', w: '#a9a798', s: '#5c6470', S: '#454c57', r: '#7d4f4f', R: '#5e3b3d',
  g: '#5e7a5f', G: '#455c47', b: '#4f6a86', B: '#3b5068', m: '#6d6288', y: '#94835a', Y: '#75683f', n: '#5d4a3f', c: '#8b8672', d: '#2a2f38',
}
// Twelve wide; a row of six is mirrored.
const ART: Record<string, string[]> = {
  hero: ['...kkk', '..khhh', '.khhhh', '.khkkk', '.khkff', '.khkfk', '.kkHff', '.khHHH', 'khhhhh', 'khkssw', 'ffkssw', '.kkkkk', '..kSSk', '..kk..'],
  bug: ['k.....', '.k..kk', '..kkRR', '..kRrr', 'k.kwkr', '.kkkkr', '..krrr', 'kkkrRr', '..krrr', '.kkrRr', 'k..krr', '....kk'],
  flaky: ['.kkkkk', 'kggggg', 'kgGGGG', 'kgkwgg', 'kgkkgg', 'kggggg', 'kggkkk', 'kgkwkw', 'kggkkk', 'kGGGGG', '.kkkkk', '..kk..'],
  leak: ['......', '....kk', '...kbb', '..kbbb', '..kbwk', '.kbbkk', '.kbbbb', 'kbbbkk', 'kbbbbb', 'kBbbbb', 'kBBBbb', '.kkkkk'],
  conflict: ['.kkk........', 'krrrk...kkk.', 'krwkk..kbbbk', 'krkkrkkkkwbk', '.krrrkkbkkbk', '..kkrrbbbbk.', '...krrbbkk..', '...krmmbk...', '...kmmmmk...', '..kmmmmmmk..', '..kmkmmkmk..', '...k.kk.k...'],
  legacy: ['kkkkkk', 'kccccc', 'kckkkk', 'kckdrd', 'kckdrr', 'kckddd', 'kckkkk', 'kckwkw', 'kckkkk', 'kccccc', 'kkkkkk', '.kSkSk'],
  duck: ['............', '....kkkk....', '...kyyyyk...', '..kykyyyk...', '.YYYyyyyk...', '..kYyyyk..k.', '...kyyykkkyk', '..kyyyyyyyyk', '..kyyYYYyyk.', '..kyyyyyyYk.', '...kYYYYYk..', '....kkkkk...'],
}
const ICON: Record<Weapon | 'shot' | 'heart' | 'none', string[]> = {
  lint: ['...s...', '.s.s.s.', '..www..', 'sswSwss', '..www..', '.s.s.s.', '...s...'], grep: ['.sss...', 's...s..', 's...s..', 's...s..', '.sssw..', '....ww.', '.....ww'],
  tests: ['.......', '......g', '.....gg', 'g...gg.', 'gg.gg..', '.ggg...', '..g....'], refactor: ['.mmmmm.', 'm.....m', 'm.mmm.m', 'm.m.m.m', 'm.mmm.m', 'm.....m', '.mmmmm.'],
  hotfix: ['...yyy.', '..yyy..', '.yyy...', '.yyyyy.', '...yy..', '..yy...', '..y....'], duck: ['..yy...', '.ykyy..', 'YYyyy..', '..yy..y', '.yyyyyy', '.yyyyy.', '..yyy..'],
  shot: ['.......', '......g', '.....gg', 'g...gg.', 'gg.gg..', '.ggg...', '..g....'], heart: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], none: ['.dd.dd.', 'd..d..d', 'd.....d', 'd.....d', '.d...d.', '..d.d..', '...d...'],
}
function pixels(rows: string[], id: string): string {
  const full = rows.map(r => (r.length === 6 ? r + [...r].reverse().join('') : r)), w = full[0]!.length, by: Record<string, string> = {}
  full.forEach((r, y) => { for (let x = 0; x < w;) { let n = 1; while (r[x + n] === r[x] && x + n < w) n++; const c = C[r[x]!]; if (c) by[c] = `${by[c] ?? ''}M${x} ${y}h${n}v1h-${n}z`; x += n } })
  return `<symbol id="${id}" viewBox="0 0 ${w} ${full.length}">${Object.entries(by).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</symbol>`
}
const DEFS = `<defs>${Object.entries(ART).map(([k, a]) => pixels(a, k)).join('')}${Object.entries(ICON).filter(([k]) => k !== 'duck').map(([k, a]) => pixels(a, k === 'shot' ? 'shot' : `i-${k}`)).join('')}${pixels(ICON.duck, 'i-duck')}<symbol id="poof" viewBox="0 0 9 9"><path fill="#6b6f78" d="M1 1h2v2h-2zM6 0h2v2h-2zM0 6h2v2h-2zM6 6h2v2h-2zM4 4h1v1h-1z"/></symbol></defs>`
const STYLE = '<style>text{font:600 12px ui-monospace,Menlo,Consolas,monospace;fill:#8a909a}.say{text-anchor:middle;fill:#a9a798;font-size:13px;paint-order:stroke;stroke:#101216;stroke-width:4px}.up{text-anchor:middle;fill:#94a58f;font-size:11px;paint-order:stroke;stroke:#101216;stroke-width:3px}</style>'

/** Shown only between two moments of the picture. */
const during = (a: number, b: number, end: number, svg: string) =>
  a <= 0 && b >= end ? svg
    : `<g opacity="${a <= 0 ? 1 : 0}">${a > 0 ? `<set attributeName="opacity" to="1" begin="${f1(a)}s" fill="freeze"/>` : ''}${b < end ? `<set attributeName="opacity" to="0" begin="${f1(b)}s" fill="freeze"/>` : ''}${svg}</g>`

function hud(s: Run, w: number) {
  const L = -w / 2 + 12, R = w / 2 - 12, y = -58
  const hearts = Array.from({ length: s.max }, (_, i) => `<use href="#i-${i < s.hp ? 'heart' : 'none'}" x="${L + 62 + i * 12}" y="${y}" width="10" height="10"/>`).join('')
  const arms = (Object.entries(s.weapons) as [Weapon, number][]).map(([k, l], i) => `<use href="#i-${k}" x="${R - 26 - i * 33}" y="${y - 1}" width="13" height="13"/><text x="${R - 10 - i * 33}" y="${y + 10}">${l}</text>`).join('')
  return `<text x="${L}" y="${y + 10}">Wave ${waveOf(s)}</text>${hearts}${arms}<rect x="${-w / 2}" y="65" width="${f1((w * Math.min(s.xp, need(s))) / need(s))}" height="3" fill="#4d6f73"/>`
}
function frame(w: number, hall: number, inside: string) {
  const [a, b] = HALLS[hall] ?? HALLS[0]
  let tiles = ''
  for (let x = -360; x < 360; x += 48) for (let y = -68; y < 68; y += 34) if ((x / 48 + (y + 68) / 34) % 2) tiles += `M${x} ${y}h48v34h-48z`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="136" viewBox="${-w / 2} -68 ${w} 136" shape-rendering="crispEdges">${STYLE}${DEFS}<rect x="-400" y="-68" width="800" height="136" fill="${a}"/><path d="${tiles}" fill="${b}"/>${inside}</svg>`
}
export function draw(beat: Beat, width: number): string {
  const w = clamp(Math.round(width), 320, 720), end = beat.ticks * TICK
  const bodies = beat.tracks.filter(t => t.pts.some(p => Math.abs(p[0]) < w / 2 + 30)).map(t => {
    const a = t.from * TICK, len = (t.pts.length - 1) * TICK, b = a + len, n = Math.max(1, Math.ceil(len / 0.5))
    const at = (i: number) => t.pts[Math.round((i / n) * (t.pts.length - 1))]!
    const kind = t.k === 'ghost' ? 'flaky' : t.k, h = kind === 'hero' ? t.size * 14 / 12 : t.size
    const first = at(0)
    const move = len > 0 ? `<animateTransform attributeName="transform" type="translate" values="${Array.from({ length: n + 1 }, (_, i) => at(i).map(v => Math.round(v)).join(' ')).join(';')}" begin="${f1(a)}s" dur="${f1(len)}s" fill="freeze"/>` : ''
    const blink = kind === 'flaky' ? '<animate attributeName="opacity" values="1;1;.3;1" keyTimes="0;.5;.7;1" dur="4.2s" repeatCount="indefinite"/>' : ''
    return { z: first[1], svg: during(a, b >= end - 0.05 ? end : b, end, `<g transform="translate(${Math.round(first[0])} ${Math.round(first[1])})">${move}<use href="#${kind}" x="${-t.size / 2}" y="${f1(-h / 2)}" width="${t.size}" height="${f1(h)}">${blink}</use>${kind === 'hero' ? '<!--orbit-->' : ''}</g>`) }
  }).sort((p, q) => p.z - q.z).map(o => o.svg).join('')
  const L = beat.huds[0]?.run.weapons.lint ?? 0, r = 26 + L * 4
  const orbit = L ? `<g>${Array.from({ length: 1 + L }, (_, i) => { const q = (i / (1 + L)) * 6.283; return `<use href="#i-lint" x="${f1(Math.cos(q) * r - 5.5)}" y="${f1(Math.sin(q) * r - 5.5)}" width="11" height="11"/>` }).join('')}<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="2.4s" repeatCount="indefinite"/></g>` : ''
  const fxs = beat.fx.filter(f => f.a < end).map(f => during(f.a, f.b, end, f.svg)).join('')
  const huds = beat.huds.map((h, i) => during(h.at, beat.huds[i + 1]?.at ?? end, end, hud(h.run, w))).join('')
  return frame(w, beat.hall, bodies.replace('<!--orbit-->', orbit) + fxs + huds)
}
/** Nobody working: the desk, the hero, the duck. Nothing moves. */
export function rest(s: Run, width: number): string {
  const w = clamp(Math.round(width), 320, 720)
  return frame(w, s.hall, `<use href="#hero" x="-13" y="-14" width="26" height="30"/><use href="#duck" x="18" y="0" width="16" height="16"/><text x="0" y="42" class="say">Resting until Claude is working</text>${hud(s, w)}`)
}
