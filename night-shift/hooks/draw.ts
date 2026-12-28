// Turns a stretch of a run into one animated picture.
import { ART, FOES, HEROES, ICON, pixels, RELICS, WEAPONS } from './content'
import type { Hero, Relic, Room, Weapon } from './content'
import { copy, doorX, fit, HUD, placeOf, planned, ROOMS, secs, TOP, WAIT } from './game'
import type { Beat, Card, Run, Track } from './game'

const n1 = (n: number) => String(Math.round(n * 10) / 10)
const icon = (id: string, x: number, y: number, z: number, more = '') => `<use href="#i-${id}" x="${n1(x)}" y="${n1(y)}" width="${z}" height="${z}"${more}/>`
const text = (x: number, y: number, t: string | number, cls = '') => `<text x="${n1(x)}" y="${n1(y)}"${cls ? ` class="${cls}"` : ''}>${t}</text>`
const NAMES: Record<Room, string> = { fight: 'Fight', elite: 'Elite', loot: 'Treasure', rest: 'Rest', boss: 'Boss' }

const STYLE = `<style>text{font:600 12px ui-monospace,Menlo,Consolas,monospace;fill:#969ba3}symbol path{shape-rendering:crispEdges}.hi{fill:#c9c5b2;font-size:13px}.mid{text-anchor:middle}.end{text-anchor:end}.say{text-anchor:middle;fill:#c9c5b2}.big{text-anchor:middle;fill:#d5d0ba;font-size:23px}.dmg,.crit,.heal{text-anchor:middle;font-size:12px;fill:#c9c5b2;paint-order:stroke;stroke:#0b0d11;stroke-width:3px}.crit{fill:#d9b978;font-size:16px}.heal{fill:#93bb87}</style>`
const SYMBOLS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(ART).filter(([k]) => k !== 'hero').map(([k, a]) => [k, pixels(a, k)])),
  ...Object.fromEntries((Object.keys(HEROES) as Hero[]).map(h => [`hero-${h}`, pixels(ART.hero!, `hero-${h}`, { h: HEROES[h].hood[0], H: HEROES[h].hood[1] })])),
  // Flat and pale: laid over a body for the instant it is hit.
  ...Object.fromEntries(Object.entries(ART).map(([k, a]) => [`${k}-lit`, pixels(a.map(r => r.replace(/[^.]/g, 'k')), `${k}-lit`, { k: k === 'hero' ? '#c07a70' : '#e4dfcd' })])),
  ...Object.fromEntries(Object.entries(ICON).map(([k, a]) => [`i-${k}`, pixels(a, `i-${k}`)])),
}
const EXTRA = `<g id="spark"><path d="M0 -11L2 -2L11 0L2 2L0 11L-2 2L-11 0L-2 -2z" fill="#ead9a8"/><circle r="6" fill="#ead9a8" opacity=".25"/></g>
<g id="bolt"><path d="M-30 0L0 -4L8 0L0 4z" fill="#5fa09a" opacity=".45"/><path d="M-12 0L0 -2.5L8 0L0 2.5z" fill="#d5ece6"/></g>
<g id="debris" fill="currentColor"><path d="M-10 -3h4v4h-4zM5 -9h3v3h-3zM-4 -11h3v3h-3zM7 3h4v4h-4zM-7 6h3v3h-3zM1 8h4v4h-4z"/><path d="M-2 -2h4v4h-4z" fill="#d8d2be"/></g>
<radialGradient id="dark" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="700"><stop offset="0" stop-color="#05070a" stop-opacity="0"/><stop offset=".17" stop-color="#05070a" stop-opacity=".04"/><stop offset=".42" stop-color="#05070a" stop-opacity=".36"/><stop offset="1" stop-color="#05070a" stop-opacity=".62"/></radialGradient>
<linearGradient id="wash" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>`

/** The floor is drawn on past the picture's foot, so a panel taller than it said still shows floor. */
const SPARE = 1.5
/** The same room always looks the same: every mark comes from its seed. */
function rooms(s: Run, id: string): string {
  const [floor, speck, wall, dark, light] = placeOf(s).c, W = s.w, bottom = Math.round(s.h * SPARE)
  let q = s.seed + 7
  const rnd = () => { q = (q * 16807 + 11) % 2147483647; return q / 2147483647 }
  let slabs = '', marks = '', cracks = '', bricks = ''
  for (let y = TOP; y < bottom; y += 34) for (let x = 16; x < W - 16; x += 46) {
    if (rnd() < 0.42) slabs += `M${x} ${y}h${Math.min(45, W - 16 - x)}v33h-${Math.min(45, W - 16 - x)}z`
    for (let k = 0; k < (y > s.h ? 1 : 3); k++) marks += `M${Math.round(x + rnd() * 42)} ${Math.round(y + rnd() * 30)}h${rnd() < 0.3 ? 4 : 2}v2h-2z`
    if (rnd() < 0.09) cracks += `M${x + 8} ${y + 6}l7 6l-3 6l9 8`
  }
  for (let y = HUD + 6, row = 0; y < TOP; y += 14, row++) for (let x = 16 - (row % 2) * 15; x < W - 16; x += 30) if (rnd() < 0.75) bricks += `M${Math.max(16, x)} ${y}h${Math.min(28, W - 16 - x, x + 28 - 16)}v12h-${Math.min(28, W - 16 - x, x + 28 - 16)}z`
  let grid = ''
  for (let y = TOP + 34; y < bottom; y += 34) grid += `M16 ${y}h${W - 32}`
  for (let x = 62; x < W - 16; x += 46) grid += `M${x} ${TOP}V${bottom}`
  const y1 = TOP + 60 + rnd() * 120, x1 = 60 + rnd() * (W - 120)
  const cable = `M16 ${n1(y1)}C${n1(x1)} ${n1(y1 + 60)} ${n1(x1 - 90)} ${n1(y1 + 150)} ${W - 16} ${n1(y1 + 110 + rnd() * 90)}`
  const lamps = Array.from({ length: Math.round(W / 200) }, (_, i) => 70 + i * 200 + rnd() * 50).map(x => `<path d="M${n1(x - 11)} ${HUD + 10}h22v7h-22z" fill="${light}"/><path d="M${n1(x - 11)} ${HUD + 17}h22L${n1(x + 70)} ${TOP + 150}H${n1(x - 70)}z" fill="${light}" opacity=".055"/><ellipse cx="${n1(x)}" cy="${TOP + 34}" rx="62" ry="34" fill="${light}" opacity=".09"/>`).join('')
  const leds = Array.from({ length: 7 }, () => `<rect x="${Math.round(30 + rnd() * (W - 65))}" y="${Math.round(HUD + 24 + rnd() * 14)}" width="3" height="3" fill="${light}" opacity=".7">${rnd() < 0.5 ? `<animate attributeName="opacity" values=".7;.15;.7" dur="${n1(2 + rnd() * 3)}s" repeatCount="indefinite"/>` : ''}</rect>`).join('')
  const props = s.props.map(p => `<ellipse cx="${n1(p.x)}" cy="${n1(p.y + 18)}" rx="23" ry="8" fill="#000" opacity=".4"/><use href="#${p.k}" x="${n1(p.x - 24)}" y="${n1(p.y - 30)}" width="48" height="48"/>`).join('')
  return `<g id="${id}"><rect y="${HUD}" width="${W}" height="${bottom - HUD}" fill="${dark}"/><rect x="16" y="${TOP}" width="${W - 32}" height="${bottom - TOP}" fill="${floor}"/><path d="${slabs}" fill="${speck}" opacity=".6"/><path d="${marks}" fill="${wall}" opacity=".5"/><path d="${grid}" stroke="${dark}" stroke-width="1.5" opacity=".55"/><path d="${cracks}" stroke="${dark}" stroke-width="2" fill="none" opacity=".8"/>
<path d="${cable}" stroke="#000" stroke-width="6" fill="none" opacity=".25" transform="translate(0 3)"/><path d="${cable}" stroke="${wall}" stroke-width="4" fill="none"/>
<path d="M16 ${HUD + 4}h${W - 32}V${TOP}h-${W - 32}z" fill="${dark}"/><path d="${bricks}" fill="${wall}" opacity=".72"/><path d="M0 ${HUD}h${W}v6h-${W}zM0 ${HUD}h16V${bottom}h-16zM${W - 16} ${HUD}h16V${bottom}h-16z" fill="${wall}"/><path d="M16 ${TOP}V${bottom}M${W - 16} ${TOP}V${bottom}" stroke="${light}" opacity=".2" stroke-width="2"/><rect x="16" y="${TOP}" width="${W - 32}" height="26" fill="url(#wash)"/>${leds}${lamps}${props}</g>`
}
/** Shown only between two moments of the picture. */
const during = (a: number, b: number, end: number, svg: string) =>
  a <= 0 && b >= end ? svg : `<g opacity="${a <= 0 ? 1 : 0}">${a > 0 ? `<set attributeName="opacity" to="1" begin="${secs(a)}" fill="freeze"/>` : ''}${b < end ? `<set attributeName="opacity" to="0" begin="${secs(b)}" fill="freeze"/>` : ''}${svg}</g>`

function path(t: Track, step: number) {
  const len = t.pts.length - 1, n = Math.max(1, Math.ceil(len / step))
  const at = (i: number) => t.pts[Math.round((i / n) * len)]!
  const [x, y] = t.pts[0]!
  return { open: `<g transform="translate(${Math.round(x)} ${Math.round(y)})">${len > 0 ? `<animateTransform attributeName="transform" type="translate" values="${Array.from({ length: n + 1 }, (_, i) => at(i).map(Math.round).join(' ')).join(';')}" begin="${secs(t.from)}" dur="${secs(len)}" fill="freeze"/>` : ''}`, y: at(Math.floor(n / 2))[1] }
}
function body(t: Track, end: number, hero: Hero, coarse: number): { y: number; svg: string } {
  const p = path(t, t.k === 'hero' ? 2 : coarse), z = t.size * 1.3, to = t.from + t.pts.length >= end ? end : t.from + t.pts.length
  if (t.k === 'shot') return { y: 9999, svg: during(t.from, to, end, `${p.open}<circle r="10" fill="#c07a70" opacity=".22"/><path d="M0 -6L6 0L0 6L-6 0z" fill="#c07a70"/><path d="M0 -3L3 0L0 3L-3 0z" fill="#f0d3ae"/></g>`) }
  const boss = z > 80, id = t.k === 'hero' ? `hero-${hero}` : t.k
  const bob = boss ? '0 0;0 -3;0 0' : '0 0;0 -2.5;0 0', dur = boss ? 1.4 : 0.36 + (t.from % 5) * 0.03
  const blink = t.k === 'flaky' ? '<animate attributeName="opacity" values="1;1;.35;1" keyTimes="0;.55;.7;1" dur="4.2s" repeatCount="indefinite"/>' : ''
  return { y: p.y + z / 2, svg: during(t.from, to, end, `${p.open}<ellipse cy="${n1(z * 0.45)}" rx="${n1(z * 0.36)}" ry="${n1(z * 0.13)}" fill="#000" opacity=".42"/>${t.elite ? `<ellipse cy="${n1(z * 0.42)}" rx="${n1(z * 0.5)}" ry="${n1(z * 0.2)}" fill="none" stroke="#c9ad6d" stroke-width="2" opacity=".7"/>` : ''}<g><animateTransform attributeName="transform" type="translate" values="${bob}" dur="${n1(dur)}s" repeatCount="indefinite"/><use href="#${id}" x="${n1(-z / 2)}" y="${n1(-z / 2)}" width="${n1(z)}" height="${n1(z)}">${blink}</use></g></g>`) }
}

function head(s: Run) {
  const arms = (Object.entries(s.weapons) as [Weapon, number][]).map(([w, l], i) => `<rect x="${s.w - 40 - i * 34}" y="6" width="28" height="31" fill="#1c212a"/>${icon(w, s.w - 35 - i * 34, 8, 18)}${Array.from({ length: 5 }, (_, k) => `<rect x="${s.w - 37 - i * 34 + k * 4.6}" y="30" width="3.4" height="3" fill="${k < l ? '#c9ad6d' : '#363d48'}"/>`).join('')}`).join('')
  return `<rect width="${s.w}" height="56" fill="#12151b"/>${text(12, 18, HEROES[s.hero].name, 'hi')}${text(26 + HEROES[s.hero].name.length * 7.9, 18, s.power ? `+${s.power * 4}% damage` : '')}${s.relics.map((r, i) => icon(r, 12 + i * 17, 40, 12)).join('')}${arms}`
}
const health = (s: Run) => Array.from({ length: s.max }, (_, i) => icon(i < s.hp ? 'heart' : 'empty', 12 + i * 14, 25, 12)).join('') + (s.saves ? icon('save', 16 + s.max * 14, 25, 12) : '')
function status(s: Run) {
  const boss = s.foes[0]
  if (!boss) return s.phase === 'fight' ? text(s.w - 12, 51, `${s.toCome} left`, 'end') : ''
  return `<g transform="translate(${s.w / 2 - 200} ${HUD - 56})"><rect x="60" y="68" width="280" height="25" fill="#0b0d11" opacity=".88"/><rect x="64" y="85" width="272" height="5" fill="#363d48"/><rect x="64" y="85" width="${n1((272 * Math.max(0, boss.hp)) / boss.full)}" height="5" fill="#a35f5a"/>${text(200, 81, FOES[boss.k].name, 'say')}</g>`
}
function chart(s: Run) {
  const y0 = 56, step = Math.min(62, (s.w - 49) / (ROOMS - 1)), X = (i: number) => Math.round(s.w / 2 + (i - (ROOMS - 1) / 2) * step), Y = (k: number, n: number) => y0 + 52 + (k - (n - 1) / 2) * 23
  let lines = '', walked = '', nodes = ''
  s.map.forEach((col, i) => col.forEach((k, j) => {
    const on = s.path[i] === j, gone = i < s.room && !on, x = X(i), y = Y(j, col.length)
    s.map[i + 1]?.forEach((_, m) => { const d = `M${x + 10} ${n1(y)}L${X(i + 1) - 10} ${n1(Y(m, s.map[i + 1]!.length))}`; if (on && s.path[i + 1] === m) walked += d; else if (i >= s.room - 1 && (i >= s.room || on)) lines += d })
    const here = on && i === s.room - 1
    nodes += `<g opacity="${gone ? 0.22 : on || i >= s.room ? 1 : 0.5}">${here ? `<rect x="${x - 12}" y="${n1(y - 12)}" width="24" height="24" fill="#2b323d" stroke="#c9ad6d" stroke-width="2"/>` : ''}${icon(k, x - 8, y - 8, 16)}</g>`
  }))
  return `<rect y="${y0}" width="${s.w}" height="${HUD - y0}" fill="#12151b"/>${text(s.w / 2, HUD - 8, s.last || 'Edits, tests and commits power the hero', 'mid')}${text(12, y0 + 14, `Room ${s.room} of ${ROOMS}: ${NAMES[s.kind]}`, 'hi')}${text(s.w - 12, y0 + 14, `Run ${s.life.runs + (s.phase === 'over' ? 0 : 1)}${s.life.tier ? `, tier ${s.life.tier + 1}` : ''}`, 'end')}<path d="${lines}" stroke="#39414d" stroke-width="1.5"/><path d="${walked}" stroke="#c9ad6d" stroke-width="2.5"/>${nodes}`
}
/** A choice waits: the room dims and a bar runs down. The cards lie over the picture, so they can be clicked. */
function waiting(s: Run, isPlaying: boolean) {
  const y = TOP + 46, p = planned(s), name = s.phase === 'cards' ? nameOf(s.cards[p.i]!) : NAMES[s.map[s.room]![p.i]!]
  const left = Math.max(0, 1 - (s.t - s.at) / WAIT)
  return `<rect y="${TOP}" width="${s.w}" height="${s.h * 2}" fill="#05070a" opacity=".5"/><g transform="translate(${s.w / 2 - 200} 0)"><rect x="60" y="${y - 20}" width="280" height="38" fill="#0b0d11" opacity=".85"/>${text(200, y - 4, `${p.by === 'plan' ? 'Claude’s plan' : 'Otherwise the hero'} takes ${name}`, 'say')}<rect x="70" y="${y + 6}" width="260" height="4" fill="#363d48"/><rect x="70" y="${y + 6}" width="${n1(260 * left)}" height="4" fill="#c9ad6d">${isPlaying ? `<animate attributeName="width" from="${n1(260 * left)}" to="0" begin="@at" dur="${secs(Math.max(1, WAIT - (s.t - s.at)))}" fill="freeze"/>` : ''}</rect></g>`
}
const nameOf = (c: Card) => (c.w ? WEAPONS[c.w] : RELICS[c.r!])[0]
const ABOUT: Record<Room, [string, string]> = { fight: ['Normal enemies,', 'any card'], elite: ['Two tough ones,', 'better relics'], loot: ['No fight,', 'a free relic'], rest: ['No fight,', 'heal 60%'], boss: ['One big enemy,', '+1 max health'] }
export type Option = { label: string; svg: string; key: string }
/** What can be chosen right now, each as a small picture to click. */
export function options(s: Run): Option[] {
  const list = s.phase === 'cards' ? s.cards.map(c => ({ icon: (c.w ?? c.r)! as string, name: nameOf(c), kind: c.w ? (c.lv > 1 ? `Level ${c.lv}` : 'New weapon') : 'Relic', about: (c.w ? WEAPONS[c.w] : RELICS[c.r!]).slice(1), edge: c.w ? '#4f707b' : '#6d6094' }))
    : s.phase === 'doors' ? s.map[s.room]!.map(k => ({ icon: k as string, name: NAMES[k], kind: 'Door', about: ABOUT[k] as string[], edge: '#6b5f42' })) : []
  const p = list.length ? planned(s) : null
  return list.map((o, i) => ({
    key: `${s.life.runs}-${s.room}-${s.at}-${i}`, label: `${o.name}: ${o.kind}, ${o.about.join(' ')}`,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="124" height="156" viewBox="0 0 124 156">${STYLE}<defs>${SYMBOLS[`i-${o.icon}`]}</defs><rect x="2" y="2" width="120" height="152" fill="#1a1f27" stroke="${p?.i === i ? '#c9ad6d' : o.edge}" stroke-width="3"/><rect x="38" y="14" width="48" height="48" fill="#11151b"/>${icon(o.icon, 44, 20, 36)}${text(62, 82, o.name, 'say')}${text(62, 98, o.kind, 'mid')}<g transform="translate(62 120) scale(.9)">${text(0, 0, o.about[0]!, 'mid')}${text(0, 15, o.about[1]!, 'mid')}</g></svg>`,
  }))
}
const doors = (s: Run) => s.map[s.room]!.map((k, i, all) => {
  const x = doorX(i, all.length, s.w), on = s.phase === 'walk' && i === s.pick
  return `<rect x="${x - 27}" y="${HUD + 4}" width="54" height="${TOP - HUD - 2}" fill="#05070a"/><rect x="${x - 27}" y="${HUD + 4}" width="54" height="${TOP - HUD - 2}" fill="#c9ad6d" opacity="${on ? 0.16 : 0.03}"/><path d="M${x - 27} ${TOP + 2}V${HUD + 4}h54V${TOP + 2}" fill="none" stroke="${on ? '#c9ad6d' : '#4a525e'}" stroke-width="4"/>${icon(k, x - 12, HUD + 12, 24)}<rect x="${x - 34}" y="${TOP + 6}" width="68" height="18" fill="#0b0d11" opacity=".8"/>${text(x, TOP + 19, NAMES[k], on ? 'say' : 'mid')}`
}).join('')
function recap(s: Run) {
  const y = Math.round((TOP + s.h) / 2) - 60, m = s.w / 2, got = [...Object.keys(s.weapons), ...s.relics] as (Weapon | Relic)[], w = got.length * 24
  return `<rect y="${HUD}" width="${s.w}" height="${s.h * 2}" fill="#05070a" opacity=".9"/>${text(m, y, s.won ? 'Shipped' : 'Run over', 'big')}${text(m, y + 28, s.won ? `All ${ROOMS} rooms. The next run is harder.` : `${s.by.charAt(0).toUpperCase()}${s.by.slice(1)} got you in room ${s.room}`, 'say')}${got.map((g, i) => icon(g, m - w / 2 + i * 24, y + 46, 20)).join('')}${text(m, y + 92, `${s.kills} defeated. Best room ${s.life.best}. Wins ${s.life.wins}.`, 'mid')}${text(m, y + 118, 'New run in a moment', 'mid')}`
}

/** A picture the app will take: past `most` characters it is drawn again with rougher paths and fewer numbers. */
export function draw(beat: Beat, most = 128000): string {
  for (const coarse of [4, 6, 9]) { const svg = scene(beat, coarse); if (svg.length <= most) return svg }
  return scene({ ...beat, events: beat.events.filter(e => e.svg.includes('class="say"')) }, 14)
}
function scene(beat: Beat, coarse: number): string {
  const end = beat.ticks, first = beat.views[0]!.run
  const spans: { at: number; to: number; run: Run }[] = []
  for (const v of beat.views) { const l = spans.at(-1); if (l && l.run.room === v.run.room && l.run.seed === v.run.seed) continue; if (l) l.to = v.at; spans.push({ at: v.at, to: end, run: v.run }) }
  const ground = spans.map((r, i) => during(r.at, r.to, end, rooms(r.run, `room${i}`))).join('')
  const heroAt = (i: number) => beat.views.filter(v => v.at <= i).at(-1)?.run ?? first
  const bodies = beat.tracks.map(t => {
    const s = heroAt(t.from), b = body(t, end, s.hero, coarse), L = t.k === 'hero' ? s.weapons.lint ?? 0 : 0
    if (!L) return b
    const r = (30 + L * 5) * (s.relics.includes('monitor') ? 1.25 : 1)
    const p = path(t, 2)
    return { y: b.y, svg: b.svg + during(t.from, Math.min(end, t.from + t.pts.length), end, `${p.open}<circle r="${n1(r)}" fill="none" stroke="#c9c5b2" stroke-width="1.5" opacity=".14"/><g>${Array.from({ length: 1 + L }, (_, i) => { const a = (i / (1 + L)) * 6.283; return icon('lint', Math.cos(a) * r - 8, Math.sin(a) * r - 8, 16) }).join('')}<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1.8s" repeatCount="indefinite"/></g></g>`) }
  }).sort((a, b) => a.y - b.y).map(b => b.svg).join('')
  const lit = beat.tracks.filter(t => t.k === 'hero').map(t => during(t.from, Math.min(end, t.from + t.pts.length), end, `${path(t, 3).open}<rect x="-1200" y="-1200" width="2400" height="2900" fill="url(#dark)"/></g>`)).join('')
  // Each layer is sent once for as long as it stays the same.
  const layer = (f: (s: Run) => string) => {
    const spans: { at: number; to: number; svg: string }[] = []
    beat.views.forEach((v, i) => { const svg = f(v.run), to = beat.views[i + 1]?.at ?? end, l = spans.at(-1); if (l?.svg === svg) l.to = to; else spans.push({ at: v.at, to, svg }) })
    return spans.filter(l => l.svg).map(l => during(l.at, l.to, end, l.svg.replace('@at', secs(l.at)))).join('')
  }
  const over = layer(s => (s.phase === 'doors' || s.phase === 'walk' ? doors(s) : '')) + layer(head) + layer(health) + layer(status) + layer(chart) + layer(s => (s.phase === 'cards' || s.phase === 'doors' ? waiting(s, true) : s.phase === 'over' ? recap(s) : ''))
  const events = beat.events.filter(e => e.at < end)
  const says = events.filter(e => e.svg.includes('class="say"')), fx = events.filter(e => !e.svg.includes('class="say"'))
  const show = (list: typeof events) => list.map(e => during(e.at, e.at + e.len, end, e.svg)).join('')
  const shakes = beat.shakes.filter((t, i, all) => t < end && (i === 0 || t - all[i - 1]! > 3)).map(t => `<animateTransform attributeName="transform" type="translate" values="0 0;4 -2;-4 2;2 2;-1 0;0 0" begin="${secs(t)}" dur=".35s"/>`).join('')
  return page(first, `<clipPath id="in"><rect y="${HUD}" width="${first.w}" height="${first.h * 2}"/></clipPath><g clip-path="url(#in)"><g>${shakes}${ground}${bodies}${lit}${show(fx)}</g></g>${over}${show(says)}`)
}
/** Nobody working: the hero waits by the fire. */
export function rest(run: Run, h = run.h, w = run.w): string {
  const s = copy(run)
  fit(s, h, w)
  const isChoice = s.phase === 'cards' || s.phase === 'doors', y = Math.round((TOP + s.h) / 2)
  const people = s.phase === 'over' ? '' : `<ellipse cx="200" cy="${y + 34}" rx="70" ry="24" fill="#c09a5a" opacity=".13"><animate attributeName="opacity" values=".13;.08;.13" dur="3.4s" repeatCount="indefinite"/></ellipse>${icon('rest', 187, y + 8, 28)}<ellipse cx="152" cy="${y + 31}" rx="13" ry="5" fill="#000" opacity=".4"/><use href="#hero-${s.hero}" x="135" y="${y}" width="34" height="34"/>${icon('duck', 238, y + 14, 20)}`
  s.props = s.props.filter(p => Math.hypot(p.x - s.w / 2, p.y - y - 16) > 95)
  return page(s, `${rooms(s, 'room')}<g transform="translate(${s.w / 2} ${y + 16})"><rect x="-1200" y="-1200" width="2400" height="2900" fill="url(#dark)"/></g><g transform="translate(${s.w / 2 - 200} 0)">${people}</g>${isChoice ? waiting(s, false) : text(s.w / 2, y + 74, 'Resting until Claude is working', 'say')}${head(s)}${health(s)}${chart(s)}`)
}
function page(s: Run, inside: string) {
  // Only the sprites in use are sent. The markup is large, so the panel always scales it down to its own width.
  const used = Object.keys(SYMBOLS).filter(k => inside.includes(`#${k}"`)).map(k => SYMBOLS[k]).join(''), tall = Math.round(s.h * SPARE)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="${Math.round((2400 * tall) / s.w)}" viewBox="0 0 ${s.w} ${tall}">${STYLE}<defs>${used}${EXTRA}</defs><rect width="${s.w}" height="${tall}" fill="#0b0d11"/>${inside}</svg>`
}
