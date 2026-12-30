import type { Form } from '../types'

export type Grid = (string | null)[][]
export const H = 44
const OR = '#d2764f', DK = '#a9573a', LT = '#e69372', INK = '#231a15'
const FONT: Record<string, string> = { A: '757555', B: '656567', C: '744447', D: '655556', E: '746447', F: '746444', H: '557555', I: '722227', L: '444447', M: '577555', N: '655555', O: '755557', R: '656555', S: '743117', W: '555775', T: '722222', V: '555552' }

/** The checkpoint, t seconds in, drawn into a w by 44 grid of colors. */
export function scene(w: number, t: number, form: Pick<Form, 'look' | 'stamp' | 'warnings' | 'isReal'>, since = 0): string[][] {
  const g: string[][] = Array.from({ length: H }, () => Array<string>(w).fill('#2f3324'))
  const B = (x: number, y: number, a: number, b: number, c: string, clip?: [number, number, number, number]) => {
    const [cx, cy, cw, ch] = clip ?? [0, 0, w, H]
    for (let j = Math.max(cy, Math.round(y)); j < Math.min(cy + ch, H, Math.round(y + b)); j++) for (let i = Math.max(cx, Math.round(x)); i < Math.min(cx + cw, w, Math.round(x + a)); i++) g[j]![i] = c
  }
  const say = (s: string, x: number, y: number, c: string) => [...s].forEach((ch, k) => [...(FONT[ch] ?? '000000')].forEach((row, j) => { for (let i = 0; i < 3; i++) if (Number(row) & (4 >> i)) B(x + k * 4 + i, y + j, 1, 1, c) }))
  // Bricks, the window, the desk.
  for (let y = 0; y < 34; y += 5) { B(0, y, w, 1, '#262a1d'); for (let x = (y / 5) % 2 ? 0 : 6; x < w; x += 12) B(x, y, 1, 5, '#262a1d') }
  const room = w >= 56 ? w - 20 : w, ww = Math.min(44, room - 6), wx = Math.floor((room - ww) / 2), win: [number, number, number, number] = [wx, 3, ww, 31]
  B(wx - 2, 1, ww + 4, 35, '#1b1d15')
  ;['#6c7355', '#666c50', '#5e6449', '#555b42', '#4b503a'].forEach((c, k) => B(wx, 3 + k * 6, ww, 7, c, win))
  // The queue: all of them are them.
  for (let k = 0; k < 4; k++) {
    const x = wx + ww - 5 - k * 9, y = 24 + Math.round(Math.sin(t * 2 + k * 2))
    B(x, y, 7, 5, '#434936', win); B(x + 1, y + 5, 1, 2, '#3a402f', win); B(x + 5, y + 5, 1, 2, '#3a402f', win); B(x + 1, y + 1, 1, 1, '#2a2e20', win); B(x + 5, y + 1, 1, 1, '#2a2e20', win)
  }
  // Him.
  const isIn = t < 0.9, gone = form.stamp && since > 0.75 ? (since - 0.75) * 90 * (form.stamp === 'allow' ? 1 : -1) : 0
  const cx = wx + Math.floor(ww / 2) + (isIn ? -Math.round((0.9 - t) * 48) : 0) + Math.round(gone)
  const hop = isIn || gone ? -Math.abs(Math.round(Math.sin(t * 11) * 2)) : form.stamp === 'allow' ? -Math.abs(Math.round(Math.sin(since * 10) * 3)) : form.stamp === 'deny' ? 1 : Math.round(Math.sin(t * 2.4) * 0.6)
  const isCoat = form.look === 'coat', by = (isCoat ? 27 : 33) + hop
  const p = (x: number, y: number, a: number, b: number, c: string) => B(cx + x, by + y, a, b, c, win)
  if (isCoat) { p(-11, -3, 22, 16, '#a5854c'); p(-11, -3, 3, 16, '#7d6338'); p(8, -3, 3, 16, '#7d6338'); p(-1, -3, 2, 16, '#3d3728'); if (Math.floor(t * 1.3) % 5 !== 1) { p(-7, 0, 5, 3, '#1c1a14'); p(-6, 1, 1, 1, OR); p(-4, 1, 1, 1, OR) } }
  else for (const x of [-9, -5, 3, 7]) p(x, -4, 2, 5, DK)
  p(-11, -17, 22, 14, OR); p(-11, -17, 22, 1, LT); p(-11, -4, 22, 1, DK); p(-14, -12, 3, 4, OR); p(11, -12, 3, 4, OR)
  const isShifty = form.warnings.length > 0 && !form.stamp, look = isShifty ? (Math.floor(t * 1.6) % 2 ? 0 : 1) : 0
  if (form.stamp === 'allow') for (const x of [-7, 4]) { p(x, -12, 3, 1, INK); p(x, -11, 1, 1, INK); p(x + 2, -11, 1, 1, INK) }
  else if (t % 3.1 < 0.12) for (const x of [-7, 4]) p(x, -11, 3, 1, INK)
  else for (const x of [-7, 4]) { p(x, -14, 3, 5, INK); p(x + (isShifty ? look * 2 : 0), -14, 1, 1, '#f4e9d2') }
  if (form.stamp === 'deny') { p(-7, -15, 3, 1, DK); p(4, -15, 3, 1, DK); p(5, -8, 1, 2, '#8fb3b8') }
  if (form.look === 'mustache') { p(-7, -8, 6, 2, INK); p(1, -8, 6, 2, INK); p(-9, -9, 2, 2, INK); p(7, -9, 2, 2, INK) }
  if (form.look === 'doctor') { p(-12, -21, 24, 4, '#d9d6c4'); p(-1, -21, 2, 4, '#a63a2e'); p(-2, -20, 4, 2, '#a63a2e'); p(-11, -5, 22, 3, '#d9d6c4') }
  if (isCoat) { p(-14, -19, 28, 2, '#2c281d'); p(-8, -24, 16, 5, '#3d3728'); p(-8, -20, 16, 1, '#7a2c22') }
  B(wx - 2, 34, ww + 4, 2, '#262a1d')
  if (w >= 56) { const x = w - 19; B(x, 5, 17, 32, '#a63a2e'); B(x + 1, 6, 15, 30, '#c24a39'); say('IN', x + 5, 29, '#f2e3bd'); B(x + 4, 8, 9, 6, OR); B(x + 6, 9, 1, 2, INK); B(x + 10, 9, 1, 2, INK); say('LET', x + 3, 15, '#f2e3bd'); say('ME', x + 5, 22, '#f2e3bd') }
  B(0, 36, w, 8, '#4a3b29'); B(0, 36, w, 1, '#6a563c')
  // The stamp comes down, then leaves its mark on the desk.
  if (form.stamp) {
    const word = !form.isReal ? (form.stamp === 'allow' ? 'FINED' : 'NICE') : form.stamp === 'allow' ? 'ALLOWED' : 'DENIED', c = form.stamp === 'allow' && form.isReal ? '#5c9150' : form.isReal ? '#c0453a' : '#e0b83c'
    const tw = word.length * 4 + 5, x = wx + Math.floor((ww - tw) / 2)
    if (since > 0.12) { B(x - 1, 34, tw + 2, 10, '#1b1d15'); B(x, 35, tw, 9, '#ddd5b6'); say(word, x + 3, 36.6, c) }
    if (since < 0.3) { const y = since < 0.12 ? since * 160 : 19 - (since - 0.12) * 60; B(x + tw / 2 - 2, y - 6, 4, 14, '#1f1a12'); B(x + tw / 2 - 8, y + 8, 16, 6, c) }
  }
  return g
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const paths = (g: string[][], under?: string[][]) => {
  const by = new Map<string, string>()
  g.forEach((row, y) => { for (let x = 0; x < row.length;) { let n = 1; const c = row[x]!; while (row[x + n] === c) n++; if (!under || row.slice(x, x + n).some((_, k) => under[y]![x + k] !== c)) by.set(c, `${by.get(c) ?? ''}M${x} ${y}h${n}v1h-${n}z`); x += n } })
  return [...by].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')
}
/** The same picture for the apps: they walk in, then shifts from foot to foot. */
export function picture(w: number, form: Form): string {
  const base = scene(w, 2.4, form, 0.4), shots: string[] = []
  const at = (g: string[][], begin: number, end?: number) => shots.push(`<g opacity="0"><set attributeName="opacity" to="1" begin="${begin}s"/>${end ? `<set attributeName="opacity" to="0" begin="${end}s"/>` : ''}${paths(g, base)}</g>`)
  if (form.stamp) { at(scene(w, 2.4, form, 0.06), 0, 0.09); at(scene(w, 2.4, form, 0.2), 0.09, 0.2); at(scene(w, 2.4, form, 0.55), 0.42, 0.56) }
  else for (let k = 0; k < 6; k++) at(scene(w, k * 0.15, form), k * 0.15, (k + 1) * 0.15)
  const blink = form.stamp ? '' : `<g opacity="0"><animate attributeName="opacity" values="0;1" dur="1.3s" begin="1s" calcMode="discrete" repeatCount="indefinite"/>${paths(scene(w, 3.4, form), base)}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H}" shape-rendering="crispEdges"><title>${xml(form.name)}</title>${paths(base)}${blink}${shots.join('')}</svg>`
}
