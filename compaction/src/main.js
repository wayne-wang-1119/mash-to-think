import { W, H, cv, g, view, calm, wake } from '../../five/src/kit.js'
import make from './game.js'

const $ = q => document.querySelector(q)
let G = make(), auto = false, held = false, last = 0, started = false
const fit = () => { const r = devicePixelRatio || 1, s = Math.min(innerWidth / W, innerHeight / H), w = Math.round(W * s), h = Math.round(H * s); view.S = w * r / W; cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.width = w + 'px'; cv.style.height = h + 'px' }
const step = dt => { view.shake = Math.max(0, view.shake - dt); if (auto) G.bot(dt); G.step(dt) }
const draw = () => { g.setTransform(view.S, 0, 0, view.S, 0, 0); g.clearRect(0, 0, W, H); if (view.shake && !calm) g.translate((Math.random() - 0.5) * 6 * Math.min(1, view.shake * 4), (Math.random() - 0.5) * 6 * Math.min(1, view.shake * 4)); G.draw() }
const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height] }
const begin = () => { wake(); if (started) return; started = true; auto = false; G = make(); $('#start').hidden = true }
cv.addEventListener('pointerdown', e => { if (!started) return begin(); wake(); cv.setPointerCapture(e.pointerId); if (G.done) { G = make(); return } G.down(...at(e), e.pointerType === 'touch') })
cv.addEventListener('pointermove', e => started && G.move(...at(e)))
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => G.up())
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('button')) return; const k = e.key.toLowerCase(); if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (!started) { if (k === ' ' || k === 'enter') begin(); return } wake(); if (G.done && (k === ' ' || k === 'enter')) { G = make(); return } G.key(k) })
addEventListener('keyup', e => G.keyup(e.key.toLowerCase()))
addEventListener('blur', () => { for (const k of ['a', 'd', 'arrowleft', 'arrowright']) G.keyup(k); G.up() })
$('#go').onclick = begin
$('#mute').onclick = e => { view.muted = !view.muted; e.target.textContent = view.muted ? 'Sound on' : 'Sound off'; e.target.blur() }
addEventListener('resize', fit)
const frame = n => { if (held) return; if (started) step(Math.min(0.04, (n - last) / 1000 || 0)); last = n; draw(); requestAnimationFrame(frame) }
document.fonts.load('16px VT323').finally(() => { fit(); G = make(); requestAnimationFrame(frame) })
window.lab = { new: make, hold() { held = true }, begin, auto(v) { auto = v }, run(n, dt = 1 / 30) { for (let i = 0; i < n; i++) step(dt); draw() }, get G() { return G } }
