import type { Entry } from '../types'

const FONT = 'font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"'
const safe = (s: string) => s.replace(/[\u0000-\u001f\u007f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const short = (n: number) => (n < 1000 ? `${n}` : n < 99500 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : n < 1e6 ? `${Math.round(n / 1000)}k` : `${(n / 1e6).toFixed(1)}M`)
const rect = (x: number, y: number, w: number, h: number, fill: string, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${more}/>`
const line = (x: number, y: number, size: number, fill: string, text: string, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${FONT}${more} xml:space="preserve">${safe(text)}</text>`
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`

/** At most two lines, cut with an ellipsis. */
export function wrap(text: string, chars: number): string[] {
  const out = ['']
  for (const word of text.replace(/\s+/g, ' ').trim().split(' ').flatMap(w => [...w].length > chars ? [[...w].slice(0, chars - 1).join('') + '…'] : [w])) {
    const next = out.at(-1) ? `${out.at(-1)} ${word}` : word
    if (next.length <= chars) out[out.length - 1] = next
    else if (out.length < 2) out.push(word)
    else { out[1] = `${out[1]!.slice(0, chars - 1)}…`; break }
  }
  return out
}
const SIZE = 13, CHAR = 7.85, CELL = 8
/** Blocky fire from x0 to x1, flickering between two shapes. */
function fire(x0: number, x1: number, y: number, r: number, more = ''): string {
  const layers: [string, number][] = [['#7d2f27', 1.2], ['#c44d27', 0.9], ['#ef8a35', 0.6], ['#f9cf6b', 0.32]]
  const shape = (seed: number) => layers.map(([fill, k]) => {
    let d = ''
    for (let x = x0; x < x1; x += CELL) {
      const t = (x - x0) / (x1 - x0), wild = Math.abs(Math.sin(x * 12.9 + seed * 78.2 + k * 31)) * 0.6 + 0.7
      const h = Math.max(1, Math.round((r * k * Math.min(1, 0.3 + t * 3) * (1 - t * 0.3) * wild) / 2) * 2)
      d += `M${x} ${y - h}h${CELL}v${h * 2}h-${CELL}z`
    }
    return `<path fill="${fill}" d="${d}"/>`
  }).join('')
  const blink = (v: string) => `<animate attributeName="opacity" values="${v}" dur=".16s" calcMode="discrete" repeatCount="indefinite"/>`
  return `<g${more}><g>${blink('1;0')}${shape(1)}</g><g opacity="0">${blink('0;1')}${shape(2)}</g></g>`
}
function robot(x: number, y: number): string {
  const u = 3, p = (a: number, b: number, w: number, h: number, c: string) => rect(x + a * u, y + b * u, w * u, h * u, c)
  return p(0, 5, 3, 8, '#a14a35') + p(1, 4, 1, 1, '#d8c9a8') + p(3, 1, 10, 7, '#8fb8b0') + p(3, 1, 10, 1, '#b7d6cd') + p(5, 3, 7, 3, '#1c2b2c')
    + p(6, 4, 1, 1, '#f9cf6b') + p(10, 4, 1, 1, '#f9cf6b') + p(7, -1, 1, 2, '#5f8781') + p(4, 8, 8, 5, '#779f98') + p(6, 9, 2, 2, '#d8c9a8')
    + p(9, 8, 8, 2, '#55505e') + p(16, 7, 1, 4, '#3c3845') + p(4, 13, 2, 2, '#4d706b') + p(9, 13, 2, 2, '#4d706b')
}
/** The robot and how much of the memory is about to go. */
export function banner(w: number, all: number, picked: number, count: number, note: string): string {
  const bar = w - 24, cut = all ? Math.min(bar, Math.max(picked ? 6 : 0, Math.round((bar * picked) / all))) : 0
  const says = note || (count ? `${count} on fire. About ${short(picked)} tokens.` : 'Tap a message to torch it.')
  const rows = wrap(says, Math.floor((w - 88) / CHAR))
  return svg(w, 98, rect(0, 0, w, 98, '#221f29') + rect(0, 95, w, 3, '#4a4353') + robot(12, 14)
    + rows.map((t, i) => line(76, (rows.length > 1 ? 28 : 36) + i * 18, 14, count && !note ? '#f0a45c' : '#efe6d2', t)).join('')
    + rect(12, 74, bar, 10, '#8fb8b0') + (cut ? rect(12 + bar - cut, 74, cut, 10, '#c44d27') + fire(12 + bar - cut, 12 + bar, 77, 6) : ''))
}
/** One message. A torched one burns once, then stays charred. */
export function card(w: number, e: Entry, isBurnt: boolean): string {
  const rows = wrap(e.text, Math.floor((w - 24) / CHAR)), h = rows.length * 17 + 33
  const facts = `${e.replies} ${e.replies === 1 ? 'reply' : 'replies'}, ${short(e.tokens)} tokens`
  const words = (ink: string, dim: string, last: string, more = '') => rows.map((t, i) => line(12, 20 + i * 17, SIZE, ink, t, more)).join('') + line(12, h - 10, 11, dim, last)
  const face = (fill: string, edge: string) => rect(3, 0, w - 6, h, fill) + rect(0, 3, w, h - 6, fill) + rect(3, h - 3, w - 6, 3, edge)
  const fresh = face('#c9bfd0', '#8f8399') + words('#2a2430', '#6d6177', facts)
  if (!isBurnt) return svg(w, h, fresh)
  const groups = 9, holes: string[] = Array(groups).fill('')
  for (let y = 0; y < h; y += CELL) for (let x = 0; x < w; x += CELL) {
    const k = Math.abs(Math.sin(x * 12.9 + y * 78.2 + e.tokens) * 43758.5) % 1
    holes[Math.min(groups - 1, Math.floor((x / w) * 5 + k * 4))] += `M${x} ${y}h${CELL}v${CELL}h-${CELL}z`
  }
  const eaten = holes.map((d, i) => {
    const at = (0.12 + i * 0.07).toFixed(2), then = (0.24 + i * 0.07).toFixed(2)
    return `<path d="${d}" fill="#e8752f" opacity="0"><set attributeName="opacity" to="1" begin="${at}s"/><set attributeName="fill" to="#1f1b25" begin="${then}s"/></path>`
  }).join('')
  const jet = fire(0, w, h / 2, 13, ' opacity="1"').replace(/<\/g>$/, '<set attributeName="opacity" to="0" begin=".85s"/></g>')
  const ash = `<g opacity="0"><set attributeName="opacity" to="1" begin=".95s"/>${face('#1f1b25', '#7d2f27')}${words('#75697f', '#b5674a', 'Torched. Tap to save it.', ' text-decoration="line-through"')}</g>`
  return svg(w, h, fresh + eaten + jet + ash)
}
