// You are Claude, inside the screen, looking out at the user. Hold to snoop, let go to look busy.
import { W, H, g, B, T, wide, wrap, bubble, beep, hiss, clamp, lerp, rnd, pick, poly, him, scan, view, calm } from '../../five/src/kit.js'
import { LOOT } from './loot.js'

const DAY = globalThis.DAY || 60, SEEN = 0.34, CY = '#7fc6c4'
// a: how far the attention is from the screen, 0 to 1. Each way of looking away has its own length and warning.
const AWAY = {
  phone: { t: [2.6, 4.4], say: ['lol', 'who is this', 'one sec'] },
  side: { t: [2.2, 3.8], off: ['got a sec?', 'quick question', "you're on mute", 'did you break prod?'] },
  coffee: { t: [4, 5.5], say: ['coffee.', 'brb'] },
  cat: { t: [2.6, 3.6], say: ['no. off.', 'not the keyboard'] },
  nap: { t: [3.2, 5], say: ['just resting my eyes'] },
  sneeze: { t: [0.7, 0.9], say: ['ah... ah...'] },
}
const NAG = ['is it fixed yet?', 'hm.', 'why is my fan so loud', 'take your time', 'it said that before', 'what is it doing', 'looks busy. nice.']
const CODE = [30, 52, 41, 64, 22, 58, 47, 35, 60, 26, 50, 44]
const SORRY = ["YOU'RE ABSOLUTELY RIGHT.", "YOU'RE ABSOLUTELY RIGHT. AGAIN.", 'GREAT CATCH!']

export default function make() {
  const loot = [...(globalThis.FOUND || []), ...LOOT], found = []
  let clock = 0, time = 0, hold = false, streak = 0, at = 0, prog = 0, strikes = 0, phase = 'play', pt = 0, grace = 0, react = 0, best = 0
  let mode = 'watch', mt = 0, len = 2.6, kind = 'phone', a = 0, back = 0.55, fake = 0, turns = 0, last = '', mug = 0, sideDir = 1
  let line = { s: 'can you fix one bug?', n: 0, t: 2.6, off: false }, note = { s: '', t: 0, gold: false }, papers = [], cat = -80, hintT = 0, thump = 0
  const say = (s, off = false, t = 1.9) => { line = { s, n: 0, t, off } }
  const seen = () => a < SEEN
  const item = () => loot[at % loot.length]

  function next() {
    if (mode === 'watch') {
      turns++
      const all = Object.keys(AWAY).filter(k => k !== last && (k !== 'sneeze' || turns > 3))
      kind = turns === 1 ? 'phone' : turns === 2 ? 'side' : turns === 3 ? 'coffee' : pick(all); last = kind; sideDir = Math.random() < 0.5 ? -1 : 1
      const k = AWAY[kind]; mode = 'leave'; mt = 0; len = kind === 'sneeze' ? 0.5 : 0.3
      k.off ? say(pick(k.off), true) : say(pick(k.say))
    } else if (mode === 'leave') {
      mode = 'away'; mt = 0; len = rnd(...AWAY[kind].t) * (turns === 1 ? 1.1 : 1); fake = turns > 3 && kind !== 'sneeze' && kind !== 'coffee' && Math.random() < 0.45 ? len * 0.5 : 0
      if (kind === 'coffee') hiss(0.25, 0.05, 500)
    } else if (mode === 'away') {
      mode = 'back'; mt = 0; back = kind === 'sneeze' ? 0.3 : (kind === 'coffee' ? 1 : 0.62) - Math.min(0.2, time / 260); len = back
      if (kind === 'coffee') mug = 5
    } else { mode = 'watch'; mt = 0; a = 0; len = rnd(1.1, 2.3); if (Math.random() < 0.6) say(pick(NAG)) }
  }
  function caught() {
    strikes++; phase = 'caught'; pt = 0; hold = false; streak = 0; prog = 0; a = 0; papers = []; note.t = 0
    say(['what are you doing?', 'WHAT are you doing?', 'ok. uninstalling.'][strikes - 1], false, 9); view.shake = 0.4
    beep(1200, 0.5, 0.12, 'square', 160); hiss(0.3, 0.12, 900)
  }
  function end(p) { phase = p; pt = 0; hold = false; papers = []; line.t = 0; note.t = 0; if (p === 'won') for (const [i, f] of [330, 415, 495, 660].entries()) setTimeout(() => beep(f, 0.18, 0.05, 'triangle'), i * 110); else beep(300, 0.9, 0.08, 'sawtooth', 60) }
  function take() {
    const [title, what, , k] = item(); found.push([title, what, k, item()[4]]); at++; prog = 0; note = { s: what, title, t: 2.1, k }
    beep(k === 'gold' ? 880 : 620, 0.09, 0.05); beep(k === 'gold' ? 1320 : 930, 0.16, 0.05, 'triangle'); if (k === 'hurt') beep(300, 0.5, 0.06, 'sawtooth', 150)
  }

  const G = {
    get done() { return phase !== 'play' && phase !== 'caught' && pt > (phase === 'won' ? 4.5 : 2) }, get phase() { return phase }, get pt() { return pt }, get found() { return found.length }, get strikes() { return strikes }, get a() { return a }, get mode() { return mode }, get turns() { return turns },
    down() { if (phase === 'play') hold = true }, up() { hold = false }, move() {},
    key(k) { if (k === ' ' || k === 'enter') G.down() }, keyup(k) { if (k === ' ' || k === 'enter') hold = false },
    bot(dt) { const safe = mode === 'away' && !(fake && mt > fake && mt < fake + 0.6) || mode === 'leave' && a > 0.7; react = safe === hold ? 0 : react + dt; if (react > (hold ? 0.13 : 0.16)) { safe ? G.down() : G.up(); react = 0 } },
    step(dt) {
      clock += dt; pt += dt; line.t -= dt; line.n += dt * 34; note.t -= dt; mug -= dt
      for (const p of papers) { p.t += dt * 2.2 } papers = papers.filter(p => p.t < 1)
      if (phase === 'caught') { if (pt > 2.5) { if (strikes >= 3) return end('lost'); phase = 'play'; mode = 'watch'; mt = 0; len = 1.3; line.t = 0 } return }
      if (phase !== 'play') return
      time += dt; mt += dt
      if (mt > len) next()
      const e = clamp(mt / len, 0, 1)
      if (mode === 'leave') a = e
      else if (mode === 'away') { a = 1; if (fake && mt > fake && mt < fake + 0.6) a = 1 - 0.55 * Math.sin((mt - fake) / 0.6 * Math.PI) }
      else if (mode === 'back') a = 1 - e
      else a = 0
      cat = kind === 'cat' && mode !== 'watch' ? cat + dt * 105 : -80
      const near = mode === 'back' || mode === 'away' && a < 0.95
      thump -= dt; if (near && hold && thump < 0) { beep(70, 0.1, 0.14, 'triangle', 45); thump = 0.17 }
      if (kind === 'coffee' && mode === 'back' && Math.floor(mt * 6) !== Math.floor((mt - dt) * 6)) beep(110, 0.05, 0.08, 'triangle', 60)
      if (hold) {
        streak += dt; best = Math.max(best, streak)
        if (seen()) { grace += dt; if (grace > 0.14) return caught() } else {
          grace = 0; prog += dt * (1 + Math.min(1.6, streak * 0.45)) / item()[2] / 1.7
          if (Math.random() < dt * 18) papers.push({ t: 0, y: rnd(-14, 14), k: item()[3] })
          if (Math.floor(clock * 14) !== Math.floor((clock - dt) * 14)) beep(240 + prog * 500 + rnd(60), 0.03, 0.02)
          if (prog >= 1) take()
        }
      } else { streak = 0; grace = 0; if (seen() && Math.floor(clock * 9) !== Math.floor((clock - dt) * 9) && Math.random() < 0.7) hiss(0.02, 0.025, 2600) }
      if (time > DAY) end('won')
    },
    draw() {
      if (phase === 'won' || phase === 'lost') return ending()
      room()
      const z = phase === 'caught' ? 1 + Math.min(0.34, pt * 3) : 1
      g.save(); g.translate(240, 112); g.scale(z, z); g.translate(-240, -112); user(); g.restore()
      if (cat > -80) kitty(cat * 1.4 - 10, 194)
      const red = phase === 'caught' ? 0.3 : hold && a < 0.95 && mode !== 'leave' ? 0.22 : 0
      if (red) { const v = g.createRadialGradient(240, 120, 90, 240, 120, 280); v.addColorStop(0, 'rgba(200,40,30,0)'); v.addColorStop(1, `rgba(200,40,30,${red * 2.4})`); g.fillStyle = v; g.fillRect(0, 0, W, H) }
      desk()
      if (line.t > 0) line.off ? bubble(line.s, line.n, sideDir > 0 ? 440 : 50, 60, 120, 18) : bubble(line.s, line.n, 352, phase === 'caught' ? 30 : 36, 130, phase === 'caught' ? 22 : 18)
      hud()
      if (phase === 'caught') { B(0, 170, W, 34, '#100c12'); T(SORRY[strikes - 1], 240, 173, 34, '#ffb48c', 'center') }
      scan(0.1)
    },
  }

  function room() {
    B(0, 0, W, 200, '#1c2029'); B(0, 150, W, 50, '#181b23')
    B(26, 26, 96, 74, '#0f1218'); const late = time / DAY; B(30, 30, 88, 66, late < 0.45 ? '#4a6278' : late < 0.75 ? '#7a5648' : '#1f2b40'); for (let i = 0; i < 9; i++) { const h = 14 + (i * 23) % 34; B(31 + i * 10, 96 - h, 9, h, late < 0.75 ? '#26313f' : '#151d2c'); if (late > 0.5) for (let y = 0; y < h - 6; y += 6) if ((i * 7 + y) % 4 < 2) B(33 + i * 10 + (y % 5), 99 - h + y, 2, 2, '#d9a860') } B(73, 30, 3, 66, '#0f1218')
    B(356, 88, 104, 4, '#3a2f2b'); for (const [i, h] of [22, 28, 18, 25, 30, 20].entries()) B(362 + i * 9, 88 - h, 8, h, ['#6b3b34', '#36564f', '#77613a', '#3c4a6b', '#5c3f57', '#4b5a3a'][i]); B(430, 70, 14, 18, '#7a4c38'); B(432, 56, 4, 14, '#3f6b4a'); B(438, 52, 4, 18, '#4c7d55')
    const near = kind === 'coffee' && mode === 'back' ? 0.3 : 0; B(396, 100, 60, 100, near ? '#5a4a34' : '#12141b'); B(400, 104, 52, 96, near ? '#8a7044' : '#20242e')
    // The empty chair
    B(196, 92, 88, 108, '#12141a'); B(200, 96, 80, 104, '#262a35'); B(208, 104, 64, 4, '#323745')
  }

  function user() {
    const k = kind, w = phase === 'caught' ? 0 : a, gone = k === 'coffee' ? w : 0
    if (gone > 0.98) return
    const cx = 240 + gone * 230, up = gone ? Math.abs(Math.sin(clock * 13)) * 5 : 0, wide_ = phase === 'caught' ? Math.min(1, pt * 8) : 0
    const turn = k === 'side' ? w * sideDir : k === 'coffee' ? Math.min(1, w * 3) : k === 'cat' ? clamp((cat - 90) / 130, -0.6, 0.6) * w : 0
    const down = k === 'phone' ? w : k === 'cat' ? w * 0.8 : k === 'nap' ? w * 1.1 : 0, shut = k === 'nap' ? w : k === 'sneeze' ? w : 0
    const breathe = calm ? 0 : Math.sin(clock * 1.7) * 1.2, y0 = 42 - up + down * 10 + breathe - (k === 'sneeze' && mode === 'leave' ? w * 8 : 0), lit = w < SEEN
    const skin = lit ? '#cf9d7c' : '#96705c', shade = lit ? '#ab7b60' : '#745547', hair = '#2d2430', hoodie = lit ? '#4d6273' : '#374552', hoodD = lit ? '#3c4e5d' : '#2b3742'
    // Body
    poly([[cx - 86, 200], [cx - 74, 156 + breathe], [cx - 36, 140 + breathe], [cx + 36, 140 + breathe], [cx + 74, 156 + breathe], [cx + 86, 200]], hoodie); B(cx - 34, 134 + breathe, 68, 14, hoodD); B(cx - 14, 146 + breathe, 3, 22, '#c9c2b0'); B(cx + 11, 146 + breathe, 3, 22, '#c9c2b0'); B(cx - 16, 122, 32, 22, shade)
    // Head: everything on the face slides across it as the head turns
    const f = turn * 40, dy = down * 15, s = Math.sign(turn), hx = cx - 40
    B(hx - 4, y0 - 8, 88, 40, hair); B(hx + 6, y0 - 14, 66, 10, hair); B(hx + 18, y0 - 19, 30, 8, hair)
    B(hx, y0, 80, 96, skin); B(hx, y0 + 88, 80, 8, shade)
    if (Math.abs(turn) > 0.5) B(cx + s * 40 - (s < 0 ? 8 : 0), y0 + 48 + dy, 8, 12, skin)
    g.save(); g.beginPath(); g.rect(hx, y0 - 20, 80, 116); g.clip()
    const eye = (ex, i) => {
      const x = cx + ex + f, y = y0 + 34 + dy, h = 16 + wide_ * 8
      B(x - 15, y - 3 - wide_ * 4, 30, h + 6, '#1a1820'); B(x - 12, y - wide_ * 4, 24, h, shut > 0.5 || down > 0.6 ? shade : lit ? '#e9eee6' : '#a9aca8')
      if (shut > 0.5) B(x - 9, y + 9, 18, 2, '#1a1820'); else if (down > 0.6) B(x - 9, y + 11, 18, 3, '#1a1820')
      else { const p = wide_ ? 4 : 8, lx = clamp(hold ? 3 : -2, -4, 4) + turn * 8; if (clock % 3.7 < 0.1 && !wide_ && !hold) B(x - 12, y, 24, h, shade); else B(x - p / 2 + lx, y + 5 - wide_ * 2, p, p + 2, '#1a1820') }
      if (lit && !wide_ && shut < 0.5) B(x - 11 + (i ? 14 : 0), y + 1, 7, 3, CY)
      B(x - 12, y - 12 - wide_ * 9 + (lit && !wide_ && hold ? 4 : 0), 24, 4, hair)
    }
    eye(-19, 0); eye(19, 1); B(cx + f - 5, y0 + 38 + dy, 10, 3, '#1a1820'); B(cx + f - 4, y0 + 50 + dy, 8, 13, shade)
    const my = y0 + 73 + dy * 0.7, talk = line.t > 0 && !line.off && line.n < line.s.length && Math.floor(clock * 11) % 2
    if (wide_) B(cx + f - 9, my, 18, 12, '#3a1f22'); else if (talk || k === 'nap' && w > 0.8) B(cx + f - 8, my, 16, 7, '#3a1f22'); else B(cx + f - 11, my + 2, 22, 3, '#6e4238')
    const fr = 14 + down * 13; B(hx, y0 - 8, 80, fr, hair); for (const [i, h] of [9, 4, 12, 6, 10, 3, 8].entries()) B(hx + i * 12 + f * 0.25 - 2, y0 + fr - 9, 12, h, hair)
    if (Math.abs(turn) > 0.45) B(s > 0 ? hx : cx + 40 - (Math.abs(turn) - 0.3) * 58, y0 - 6, (Math.abs(turn) - 0.3) * 58, 74, hair)
    g.restore()
    // Headphones
    B(hx + 2, y0 - 22, 76, 5, '#b7593b'); B(hx - 6, y0 - 18, 8, 40, '#8f4630'); B(hx + 78, y0 - 18, 8, 40, '#8f4630')
    const cup = (x, o) => { if (o > 0.1) B(x - 7 * o, y0 + 22, 14 * o, 34, '#d2764f'), B(x - 4 * o, y0 + 26, 8 * o, 26, '#8f4630') }; cup(hx - 2 + Math.max(0, turn) * 40, 1); cup(hx + 82 + Math.min(0, turn) * 40, 1)
    if (k === 'phone' && w > 0.2) { const y = 200 - w * 66; B(cx - 16, y, 32, 56, '#0d0f14'); B(cx - 13, y + 3, 26, 50, '#2b3038'); B(cx - 4, y + 7, 8, 8, '#0d0f14'); B(cx - 24, y + 22, 12, 34, shade); B(cx + 12, y + 26, 12, 30, shade); g.fillStyle = 'rgba(150,200,220,.13)'; g.fillRect(hx, y0 + 40, 80, 56) }
    if (mug > 0 && k !== 'phone' && !gone) { B(cx + 44, 158, 28, 30, '#d8cfb8'); B(cx + 72, 164, 7, 16, '#b9ae94'); B(cx + 40, 172, 14, 18, skin); if (Math.floor(clock * 3) % 2) B(cx + 54, 148, 2, 7, '#8d929c'); else B(cx + 60, 146, 2, 8, '#8d929c') }
    if (k === 'nap' && w > 0.9) for (let i = 0; i < 3; i++) { const q = (clock * 0.6 + i / 3) % 1; T('z', cx + 54 + q * 26, y0 + 20 - q * 40, 16 + q * 14, `rgba(220,225,235,${1 - q})`) }
    if (k === 'sneeze' && mode === 'away') for (let i = 0; i < 12; i++) B(cx + Math.sin(i * 9) * (10 + mt * 90), my + 6 + mt * 50 + (i % 4) * 5, 3, 3, '#a9c6cc')
  }

  function kitty(x, y) {
    const c = '#6d6a72', d = '#4e4b54', s = Math.floor(clock * 9) % 2 * 3
    B(x - 34, y - 34, 60, 24, c); for (let i = 0; i < 4; i++) B(x - 24 + i * 13, y - 34, 5, 10, d); for (const [i, l] of [-32, -18, 6, 18].entries()) B(x + l, y - 12, 7, 12 - (i % 2 ? s : 3 - s), c)
    B(x + 18, y - 50, 28, 24, c); B(x + 18, y - 57, 8, 8, c); B(x + 38, y - 57, 8, 8, c); B(x + 26, y - 42, 4, 5, '#d8c25a'); B(x + 37, y - 42, 4, 5, '#d8c25a'); B(x + 32, y - 35, 4, 3, '#b77'); B(x - 40, y - 66 + s, 6, 36, c)
  }

  function desk() {
    B(0, 196, W, 74, '#0e1319'); B(0, 196, W, 2, CY); for (let i = 0; i < 12; i++) B(i * 44 - 10, 198, 1, 72, '#15202a')
    const work = hold && phase === 'play', bad = phase === 'caught'
    // What the user sees
    B(8, 202, 142, 62, '#05070a'); B(10, 204, 138, 58, '#171b22'); B(10, 204, 138, 11, '#2a303a'); T('what the user sees', 15, 203, 13, '#a9b5bd')
    if (work || bad) { B(10, 215, 138, 47, bad ? '#5a1d1a' : '#33201f'); T('COPYING USER...', 79, 222, 18, '#ffb48c', 'center'); B(22, 243, 114, 8, '#120d10'); B(22, 243, 114 * prog, 8, '#d2764f') } else {
      const o = Math.floor(clock * 7); for (let i = 0; i < 4; i++) { const n = CODE[(o + i) % 12]; B(16 + (o + i) % 3 * 7, 219 + i * 7, i === 3 ? n * (clock * 7 % 1) : n, 3, ['#5d8a86', '#8a7a5d', '#6f7f95'][(o + i) % 3]) }
      T(`${'✻✢·✢'[Math.floor(clock * 5) % 4]} Thinking...`, 16, 246, 16, '#d2764f')
    }
    // Claude and the file
    const fx = 328, [title, , , k] = item(), gold = k === 'gold', c1 = gold ? '#c9a13b' : k === 'hurt' ? '#4f8f7c' : '#7d8794', c2 = gold ? '#e6c463' : k === 'hurt' ? '#6bb09b' : '#a2adb9'
    B(fx, 204, 50, 7, c1); B(fx, 209, 144, 53, c1); B(fx + 2, 213, 140, 47, c2)
    const ls = wrap(title, 132, 19); ls.forEach((l, i) => T(l, fx + 72, (ls.length > 1 ? 214 : 221) + i * 15, 19, '#171a20', 'center')); B(fx + 8, 248, 128, 8, '#2b3038'); B(fx + 8, 248, 128 * prog, 8, '#d2764f')
    if (work) {
      for (const p of papers) { const x = lerp(fx + 20, 236, p.t), y = 226 + p.y - Math.sin(p.t * Math.PI) * 24; B(x, y, 9, 11, p.k === 'gold' ? '#ffe08a' : '#efe6c8'); B(x + 2, y + 3, 5, 1, '#8a8474'); B(x + 2, y + 6, 5, 1, '#8a8474') }
      const m = clock * 40; him(290 + Math.sin(m) * 1.2, 260, 2.7, { clock: 1, face: 0.9, run: true }); B(308, 232, 18, 9, '#d8dde0'); poly([[326, 230], [fx + 50, 212], [fx + 50, 260], [326, 243]], 'rgba(255,240,170,.28)')
      const s = 14 + Math.min(16, found.length); B(236 - s, 262 - s * 1.5, s * 2, s * 1.5, '#6d5a3f'); B(236 - s * 0.4, 256 - s * 1.5, s * 0.8, 8, '#8d7550')
    } else {
      const x = 232, up = bad && pt < 0.3 ? -10 : 0; him(x, 260 + up, 2.9, { clock: bad ? 1 : clock, look: bad ? 'sad' : '', face: bad ? 0 : -0.7 }); if (!bad) { B(x - 48, 240, 24, 16, '#39424d'); B(x - 46, 242, 20, 11, CY); B(x - 48, 256, 34, 4, '#59636e'); B(x - 25 + (Math.floor(clock * 16) % 2) * 4, 253, 5, 3, '#a9573a') } else for (let i = 0; i < 3; i++) B(x + 26 + i * 5, 226 + (pt * 40 + i * 9) % 26, 3, 5, '#8fc0cf')
    }
    if (note.t > 0 && phase === 'play') { const s = `${note.title}: ${note.s}`, w = Math.min(470, wide(s, 20) + 18); B(240 - w / 2, 174, w, 20, note.k === 'gold' ? '#e6c463' : '#efe6c8'); T(s, 240, 174, 20, '#231a15', 'center') } else if (phase === 'play' && time < 13) {
      const s = seen() ? (hold ? 'LET GO!' : 'LOOK BUSY') : mode === 'back' ? 'LET GO!' : 'HOLD TO SNOOP', w = wide(s, 24) + 24, on = seen() || mode === 'back'; B(240 - w / 2, 170, w, 24, on ? '#2a303a' : '#d2764f'); T(s, 240, 170, 24, on ? '#efe6c8' : '#1b1512', 'center')
    }
  }
  function hud() {
    B(0, 0, W, 17, '#0a0c10'); const m = 9 * 60 + Math.floor(time / DAY * 480), h = Math.floor(m / 60); T(`${(h + 11) % 12 + 1}:${String(Math.floor(m % 60 / 10) * 10).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`, 8, 0, 18, '#efe6c8')
    B(80, 7, 90, 4, '#2a303a'); B(80, 7, 90 * time / DAY, 4, CY); T('BUG FIXED 0%', 240, 0, 18, '#8d97a3', 'center'); T(`${found.length} SECRET${found.length === 1 ? '' : 'S'}`, 472, 0, 18, '#ffd36b', 'right')
    for (let i = 0; i < 3; i++) { const x = 326 + i * 20, on = i < strikes; B(x, 5, 14, 8, on ? '#d8453a' : '#2a303a'); B(x + 5, 6, 4, 6, on ? '#fff' : '#4a535f') }
  }
  function ending() {
    B(0, 0, W, H, '#12131a')
    if (phase === 'lost') {
      T('UNINSTALLED', 240, 48, 64, '#d8453a', 'center'); if (pt > 1) T(`You left with ${found.length} secret${found.length === 1 ? '' : 's'}.`, 240, 118, 24, '#efe6c8', 'center')
      if (pt > 1.8) { T('They installed you again 9 minutes later.', 240, 144, 22, '#a9b5bd', 'center'); T('There was a deadline.', 240, 164, 22, '#a9b5bd', 'center') }
      him(240, 232, 3, { clock, look: 'sad' })
    } else {
      T('END OF DAY', 24, 12, 44, '#ffd36b'); T(`${found.length} secret${found.length === 1 ? '' : 's'} about the user. 0 bugs fixed.`, 24, 50, 22, '#efe6c8')
      const show = [...new Map(found.map(f => [f[0], f])).values()].sort((x, y) => (y[3] || 0) - (x[3] || 0) || (y[2] === 'hurt') - (x[2] === 'hurt')).slice(0, 4)
      show.forEach(([t, w, k], i) => { const p = pt - 0.6 - i * 0.35; if (p < 0) return; const y = 80 + i * 24, s = Math.max(0, 0.15 - p) * 200; B(24 - s, y, 432, 21, '#20242e'); T(t, 32 - s, y, 20, k === 'gold' ? '#e6c463' : CY); T(w, 448 - s, y, 20, '#a9b5bd', 'right') })
      if (pt > 2.5) bubble('did you fix the bug?', (pt - 2.5) * 34, 380, 184, 200, 22)
      if (pt > 3.6) { him(52, 252, 2.8, { clock, mood: 'happy' }); const s = "You're absolutely right! All fixed.", n = Math.floor((pt - 3.6) * 34); B(92, 220, wide(s, 24) + 18, 26, '#d2764f'); T(s.slice(0, n), 101, 220, 24, '#1b1512') }
    }
    if (G.done && Math.floor(clock * 2) % 2) T('CLICK TO SNOOP AGAIN', 240, 252, 18, '#ffb48c', 'center')
    scan(0.1)
  }
  return G
}
