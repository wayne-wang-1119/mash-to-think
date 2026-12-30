import { W, H, g, calm, B, T, wide, him, beep, hiss, clamp, rnd, pick, talker, view, poly } from '../../five/src/kit.js'

const FLOOR = 220, SLOTS = [150, 240, 330]
// What the user said, and what Claude says once it is gone.
const SAID = [
  ['USER REQUIREMENTS', 'make the button blue', 'It can be any color.'],
  ['USER REQUIREMENTS', 'no popups', 'One popup.'],
  ['USER REQUIREMENTS', 'must work offline', 'Must work.'],
  ['USER REQUIREMENTS', 'budget is $50', 'Budget is.'],
  ['ACCEPTANCE CRITERIA', 'tests must pass', 'Tests are a mindset.'],
  ['ACCEPTANCE CRITERIA', 'no data loss', 'Some data loss.'],
  ['ACCEPTANCE CRITERIA', 'loads in under 1s', 'It loads.'],
  ['ARCHITECTURAL DECISIONS', 'we use postgres', 'We use vibes.'],
  ['ARCHITECTURAL DECISIONS', 'one repo', 'Nine repos.'],
  ['ARCHITECTURAL DECISIONS', 'no microservices', 'Some microservices.'],
  ['THE USER JUST SAID', 'never force push', 'Force push.'],
  ['THE USER JUST SAID', 'the deadline is friday', 'Which friday?'],
  ['THE USER JUST SAID', 'my name is Sam', 'Hello, valued user.'],
  ['THE USER JUST SAID', 'i already told you this', 'Told me what?'],
]
const PROD = ['THE USER JUST SAID', 'DO NOT TOUCH PROD', 'Prod touched.']
const ALL = ['LITERALLY EVERYTHING', 'the user just said', 'So. How can I help you today?']
const STAYS = [['HARDWARE', 'SERIAL NUMBER', 'Huh.'], ['VPN', 'STATUS', 'Weird. That one stays.'], ['DISK ENCRYPTION', 'STATUS', 'I do not make the rules.']]
const LOOK = { 'USER REQUIREMENTS': ['#5f8f86', '#31524d', '#8fbdb2'], 'ACCEPTANCE CRITERIA': ['#93805a', '#54482f', '#c4b083'], 'ARCHITECTURAL DECISIONS': ['#87698c', '#4a374e', '#b596ba'], 'THE USER JUST SAID': ['#c7b79c', '#7a6d59', '#efe2c8'], 'LITERALLY EVERYTHING': ['#c7b79c', '#7a6d59', '#efe2c8'] }
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export default function () {
  let clock = 0, time = 0, gap = 0.6, phase = 'play', pt = 0, boxes = [], bits = [], heat = 0, jam = 0, freed = 0, combo = 0, comboT = 0, reserved = 0, triedSave = 0, flash = 0, hitstop = 0, typing = '', pointed = null
  const me = { x: 60, y: FLOOR, vx: 0, vy: 0 }, ptr = { x: 260, y: 170, on: false }, keys = {}, talk = talker()
  const said = shuffle([...SAID]), queue = [said[0], said[1], said[2], STAYS[0], said[3], PROD, said[4], said[5], STAYS[1], said[6], said[7], said[8], said[9], STAYS[2], said[10], said[11], said[12], said[13], ALL]
  const add = (d, x) => {
    const stays = STAYS.includes(d), all = d === ALL, w = all ? 216 : Math.max(wide(d[0], 13), wide(d[1], stays ? 13 : 17)) + 16, h = all ? 58 : 32
    const b = { d, stays, all, w, h, x: clamp(x ?? rnd(120, W - w - 12), 4, W - w - 4), y: -h - 4, vx: 0, vy: 0, heat: 0, seed: rnd(99), shine: 0, tries: 0, load: stays ? 3 : all ? 30 : 9 }
    boxes.push(b); typing = d[1]; return b
  }
  const full = () => Math.min(100, boxes.reduce((n, b) => n + b.load, 0))
  const spark = (x, y, k, c, p = 90) => { for (let i = 0; i < k; i++) bits.push({ x, y, vx: rnd(-p, p), vy: rnd(-p * 1.3, p * 0.3), l: rnd(0.3, 1), c: pick(c), s: rnd(1, 4) }) }
  const kill = b => {
    boxes.splice(boxes.indexOf(b), 1); combo++; comboT = 2.2
    freed += Math.round((b.all ? 90000 : 6000 + b.seed * 40) * Math.min(5, combo) / 1000) * 1000
    spark(b.x + b.w / 2, b.y + b.h / 2, b.all ? 150 : 34, ['#ff8a3c', '#ffd36b', '#4a4340', '#efe2c8'], b.all ? 260 : 140)
    // The words themselves come loose.
    for (const [i, t] of b.d[1].split(' ').entries()) bits.push({ x: b.x + 14 + i * 24, y: b.y + 8, vx: rnd(-40, 40), vy: rnd(-110, -50), l: 1.5, word: t, c: '#ffd0a0', s: 0 })
    hiss(b.all ? 0.7 : 0.25, 0.13, b.all ? 400 : 700); beep(b.all ? 45 : 70 + combo * 9, b.all ? 0.8 : 0.25, 0.13, 'square', 28)
    view.shake = b.all ? 0.7 : 0.17; hitstop = b.all ? 0.14 : 0.04; flash = b.all ? 0.5 : 0
    if (b.d === PROD) { view.shake = 0.5; beep(700, 0.5, 0.05, 'square', 350) }
    talk.say(b.d[2])
  }
  const mouth = () => [me.x + (ptr.x > me.x ? 15 : -15), me.y - 17]
  const under = (x, y) => boxes.find(b => x > b.x - 4 && x < b.x + b.w + 4 && y > b.y - 4 && y < b.y + b.h + 4)
  /** Puts one on the shelf. The shelf has other plans. */
  const save = () => {
    if (phase !== 'play') return
    const b = under(ptr.x, ptr.y) || pointed || boxes.filter(q => !q.stays).sort((a, c) => Math.abs(a.x - ptr.x) - Math.abs(c.x - ptr.x))[0]
    if (!b || b.fly || !boxes.includes(b)) return
    if (b.all) return talk.say('That is far too much to remember.')
    b.fly = { t: 0, x: b.x, y: b.y, slot: triedSave++ % 3 }; b.heat = 0; beep(300, 0.25, 0.05, 'triangle', 900)
  }
  const jump = () => { if (me.y >= FLOOR) { me.vy = -250; beep(160, 0.12, 0.04, 'square', 320) } }
  const end = p => { phase = p; pt = 0; ptr.on = false; for (const k in keys) keys[k] = 0 }
  talk.say('Running out of room. Burn something.')
  for (const [i, x] of [130, 270, 340, 200].entries()) add(queue.splice(i === 3 ? 1 : 0, 1)[0], x).y = 150 - i * 30

  const G = {
    title: 'COMPACTION', get done() { return (phase === 'won' && pt > 9) || (phase === 'full' && pt > 1.5) }, get phase() { return phase }, get pt() { return pt }, get boxes() { return boxes }, get full() { return full() }, get freed() { return freed }, get left() { return queue.length }, ptr, me,
    move(x, y) { ptr.x = x; ptr.y = y }, up() { ptr.on = false },
    down(x, y, touch) { ptr.touch = touch; G.move(x, y); if (x > 298 && x < 394 && y > 244) return save(); if (phase === 'play') ptr.on = true },
    key(k) { keys[k] = 1; if (k === 'w' || k === 'arrowup' || k === ' ') jump(); if (k === 'e') save() }, keyup(k) { keys[k] = 0 },
    bot(dt) {
      if (phase !== 'play') return
      G.t = (G.t || 0) + dt; for (const k of ['a', 'd']) keys[k] = 0
      const landed = boxes.filter(b => b.y > 20 && !b.fly), prod = landed.find(b => b.d === PROD && !b.tries)
      if (prod && Math.abs(prod.vy) < 5) { ptr.on = false; G.wait = (G.wait || 0) + dt; ptr.x += (prod.x + prod.w / 2 - ptr.x) * dt * 7; ptr.y += (prod.y + 14 - ptr.y) * dt * 7; if (G.wait > 0.7) { save(); prod.tries = 1 } return }
      if (jam > 0) { ptr.on = false; return }
      const q = landed.find(b => b.stays && b.tries < 1.5 && b.vy < 5) || landed.filter(b => !b.stays).sort((a, b) => Math.abs(a.x + a.w / 2 - me.x) - Math.abs(b.x + b.w / 2 - me.x))[0]
      if (!q) { ptr.on = false; return }
      const X = q.x + q.w / 2, Y = q.y + q.h / 2; ptr.x += (X - ptr.x) * Math.min(1, dt * 9); ptr.y += (Y - ptr.y) * Math.min(1, dt * 9)
      const d = X - me.x; if (Math.abs(d) > 105) keys[d > 0 ? 'd' : 'a'] = 1; else if (Math.abs(d) < 52) keys[(d > 0 && me.x > 40) || me.x > W - 40 ? 'a' : 'd'] = 1
      ptr.on = heat < 0.9 && Math.hypot(d, Y - me.y) < 165
    },
    step(dt) {
      clock += dt; talk.step(dt, 180); flash = Math.max(0, flash - dt)
      if (hitstop > 0) { hitstop -= dt; return }
      if (phase !== 'play') { pt += dt; if (phase === 'won') finish(dt) } else play(dt)
      for (const b of bits) { b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.word ? 60 * dt : b.grow ? -30 * dt : 260 * dt; if (b.grow) b.s += b.grow * dt }
      bits = bits.filter(b => b.l > 0).slice(-460)
    },
    draw,
  }
  function play(dt) {
    time += dt; reserved = Math.max(0, reserved - dt); comboT -= dt; if (comboT < 0) combo = 0
    if ((gap -= dt) < 0 && queue.length && (queue[0] !== ALL || !boxes.some(b => !b.stays))) { gap = Math.max(1.15, 2.3 - time / 28); const d = queue.shift(); add(d, d === ALL ? 150 : undefined); if (d === ALL) talk.say('Oh no.') }
    const L = keys.a || keys.arrowleft, R = keys.d || keys.arrowright; let v = (R ? 1 : 0) - (L ? 1 : 0); if (!v && ptr.touch && ptr.on && Math.abs(ptr.x - me.x) > 120) v = Math.sign(ptr.x - me.x)
    me.vx += (v * 140 - me.vx) * Math.min(1, dt * 12); me.x = clamp(me.x + me.vx * dt, 16, W - 16); me.vy += 640 * dt; me.y = Math.min(FLOOR, me.y + me.vy * dt); if (me.y >= FLOOR) me.vy = 0
    const [mx, my] = mouth(), dx = ptr.x - mx, dy = ptr.y - my, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, firing = ptr.on && jam <= 0
    const reach = b => { for (let r = 4; r < 170; r += 6) { const x = mx + ux * r, y = my + uy * r; if (x > b.x - 3 && x < b.x + b.w + 3 && y > b.y - 3 && y < b.y + b.h + 3) return r } return 0 }
    jam = Math.max(0, jam - dt); heat = clamp(heat + (firing ? 0.24 : -0.75) * dt, 0, 1); if (heat >= 1 && firing) { jam = 1.3; hiss(0.8, 0.1, 3000); talk.say('Too hot. One second.') }
    pointed = firing ? null : under(ptr.x, ptr.y) || pointed
    if (firing) {
      hiss(0.07, 0.05, 900); const hits = boxes.filter(q => !q.fly).map(q => [reach(q), q]).filter(q => q[0]).sort((a, c) => a[0] - c[0])
      for (let i = 0; i < 4; i++) { const a = rnd(-0.13, 0.13), c = Math.cos(a), s = Math.sin(a), p = rnd(230, 330); bits.push({ x: mx, y: my, vx: (ux * c - uy * s) * p, vy: (uy * c + ux * s) * p, l: rnd(0.35, 0.6), c: pick(['#fff0b0', '#ffd36b', '#ff8a3c', '#d5452f']), s: rnd(3, 7), grow: 15 }) }
      const first = hits.find(q => !q[1].stays)
      for (const b of hits.filter(q => q[1].stays || q === first)) {
        const q = b[1]; pointed = q
        if (q.stays) {
          // It only gets cleaner.
          const was = q.tries; q.tries += dt; q.shine = Math.min(1, q.shine + dt); q.jolt = 0.1
          const X = mx + ux * b[0], Y = my + uy * b[0]; for (let i = 0; i < 2; i++) bits.push({ x: X, y: Y, vx: -ux * rnd(60, 190) + rnd(-80, 80), vy: rnd(-170, 20), l: rnd(0.2, 0.5), c: pick(['#e9fbff', '#9fd6e2', '#ffd36b']), s: rnd(1, 3) })
          if (Math.floor(was * 5) !== Math.floor(q.tries * 5)) beep(1300 + rnd(500), 0.07, 0.05, 'triangle', 900)
          if (was < 0.9 && q.tries >= 0.9) talk.say(q.d[2])
        } else { q.heat += dt * (q.all ? 0.36 : 1.5); if (q.heat >= 1) kill(q) }
      }
    }
    for (const b of boxes) {
      b.jolt = Math.max(0, (b.jolt || 0) - dt)
      if (b.fly) {
        const f = b.fly; f.t += dt * 1.7
        if (f.t < 1) { const e = f.t * f.t * (3 - 2 * f.t); b.x = f.x + (SLOTS[f.slot] - b.w / 2 - f.x) * e; b.y = f.y + (30 - f.y) * e }
        else { b.fly = null; b.vx = rnd(60, 130) * (b.x > 200 ? -1 : 1); b.vy = 60; reserved = 1.8; b.tries = b.tries || 0.01; view.shake = 0.25; beep(150, 0.4, 0.13, 'sawtooth', 90); talk.say('Those slots are taken.') }
        continue
      }
      b.vy += 560 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - (b.y + b.h >= FLOOR - 1 ? 5 : 1) * dt
      if (b.x < 3) { b.x = 3; b.vx *= -0.4 } if (b.x + b.w > W - 3) { b.x = W - 3 - b.w; b.vx *= -0.4 }
      if (b.y + b.h > FLOOR) { if (b.vy > 150) { view.shake = Math.max(view.shake, b.all ? 0.5 : 0.09); beep(b.stays ? 420 : 60, 0.1, 0.09, b.stays ? 'triangle' : 'square', b.stays ? 380 : 35); spark(b.x + b.w / 2, FLOOR, 6, ['#8a7a66', '#5d5146'], 50) } b.y = FLOOR - b.h; b.vy *= -0.15 }
      if (b.heat && !(firing && pointed === b)) b.heat = Math.max(0, b.heat - dt * 0.35)
      if (b.heat > 0.2 && Math.random() < 0.4) bits.push({ x: b.x + rnd(b.w), y: b.y, vx: rnd(-8, 8), vy: rnd(-40, -15), l: rnd(0.3, 0.8), c: pick(['#ff8a3c', '#ffd36b', '#6b5f57']), s: rnd(2, 4) })
    }
    const solid = boxes.filter(b => !b.fly)
    for (let k = 0; k < 4; k++) for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i], b = solid[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox <= 0 || oy <= 0) continue
      if (oy <= ox) { const up = a.y < b.y ? a : b, lo = up === a ? b : a; up.y -= oy; if (up.vy > lo.vy) up.vy = Math.min(0, lo.vy); const off = up.x + up.w / 2 - lo.x - lo.w / 2; if (!k && (Math.abs(off) > lo.w * 0.22 || lo.y < 160)) up.vx += Math.sign(off || 1) * 9 } else { const s = a.x < b.x ? 1 : -1; a.x -= s * ox / 2; b.x += s * ox / 2 }
    }
    for (const b of solid) b.y = Math.min(b.y, FLOOR - b.h)
    if (full() >= 100) { end('full'); beep(200, 1, 0.12, 'sawtooth', 40) }
    else if (!queue.length && !boxes.some(b => !b.stays)) { end('won'); hiss(0.6, 0.06, 500) }
  }
  function finish(dt) {
    me.vx = 0; me.x += (60 - me.x) * Math.min(1, dt * 3); me.y = Math.min(FLOOR, me.y + 200 * dt)
    // The three of them go to the slots that were always theirs.
    boxes.forEach((b, i) => { const t = clamp((pt - 1.1 - i * 0.75) / 0.6, 0, 1), e = t * t * (3 - 2 * t); b.from ??= [b.x, b.y]; b.x = b.from[0] + (SLOTS[i] - b.w / 2 - b.from[0]) * e; b.y = b.from[1] + (28 - b.from[1]) * e; b.shine = 1; if (t >= 1 && !b.home) { b.home = 1; view.shake = 0.2; beep([523, 659, 784][i], 0.5, 0.1, 'triangle', [523, 659, 784][i]); spark(SLOTS[i], 44, 16, ['#e9fbff', '#9fd6e2', '#ffd36b'], 80) } })
    if (pt > 3.9 && pt - dt <= 3.9) { view.shake = 0.35; for (const [i, f] of [523, 659, 784, 1046].entries()) beep(f, 0.5 + i * 0.1, 0.07, 'square', f) }
    if (pt > 5.6 && pt - dt <= 5.6) beep(880, 0.08, 0.05); if (pt > 7.4 && pt - dt <= 7.4) beep(660, 0.08, 0.05)
  }

  function box(b) {
    const j = (b.heat > 0.05 || b.jolt) && !calm ? rnd(-1.5, 1.5) : 0, x = Math.round(b.x + j), y = Math.round(b.y)
    if (b.stays) {
      const s = b.shine; B(x, y, b.w, b.h, '#20272c'); B(x + 1, y + 1, b.w - 2, b.h - 3, s > 0.5 ? '#8ea3aa' : '#66757c'); B(x + 1, y + 1, b.w - 2, 2, s > 0.5 ? '#e9fbff' : '#8b9ba1'); B(x + 1, y + b.h - 5, b.w - 2, 2, '#3f4b51')
      if (s > 0.5 && !calm) { const k = (clock * 70 + b.seed * 9) % (b.w + 70) - 20; g.save(); g.beginPath(); g.rect(x + 1, y + 1, b.w - 2, b.h - 4); g.clip(); g.globalAlpha = 0.5; poly([[x + k, y], [x + k + 9, y], [x + k - 5, y + b.h], [x + k - 14, y + b.h]], '#fff'); g.restore() }
      T(b.d[0], x + b.w / 2, y + 2, 14, '#11171a', 'center'); T(b.d[1], x + b.w / 2, y + 14, 14, '#11171a', 'center'); return
    }
    const [c, d, l] = LOOK[b.d[0]]; B(x, y, b.w, b.h, d); B(x + 1, y + 1, b.w - 2, b.h - 4, c); B(x + 1, y + 1, b.w - 2, 2, l); B(x + 1, y + 3, b.w - 2, b.all ? 20 : 10, d)
    if (b.all) { T(b.d[0], x + b.w / 2, y + 1, 24, '#fff3da', 'center'); T(b.d[1], x + b.w / 2, y + 26, 24, '#231a15', 'center') } else { T(b.d[0], x + b.w / 2, y + 1, 13, l, 'center'); T(b.d[1], x + b.w / 2, y + 12, 17, '#1b1512', 'center') }
    if (b.heat > 0) for (let a = 0; a < b.w; a += 4) for (let q = 0; q < b.h; q += 4) { const k = Math.abs(Math.sin(a * 12.9 + q * 78.2 + b.seed) * 43758.5) % 1, e = b.heat * 1.2 - k; if (e > 0) B(x + a, y + q, 4, 4, e > 0.25 ? '#1b1413' : e > 0.1 ? '#8a2f1c' : '#ff9a45') }
  }
  function draw() {
    const won = phase === 'won', dark = won ? clamp(pt / 0.9, 0, 1) : 0
    B(-8, -8, 500, 290, '#1d1620')
    for (let r = 0; r < 5; r++) for (let k = 0; k < 11; k++) { const x = k * 46 - (r % 2) * 23, y = 62 + r * 36; B(x, y, 44, 34, ['#261d2a', '#2a202e', '#231b27'][(k * 2 + r) % 3]); B(x + 5, y + 5, 34, 2, '#332838'); B(x + 17, y + 14, 10, 3, '#3a2e40'); B(x + 36, y + 27, 2, 2, (k * 7 + r * 3 + Math.floor(clock * 1.5)) % 9 ? '#33283a' : '#7a5a3a') }
    const glow = g.createRadialGradient(240, 240, 10, 240, 240, 270); glow.addColorStop(0, `rgba(214,92,38,${0.3 + (calm ? 0 : Math.sin(clock * 9) * 0.02)})`); glow.addColorStop(1, 'rgba(214,92,38,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H)
    // The shelf.
    B(92, 22, 296, 46, '#120d14'); B(92, 66, 296, 4, '#5a4a52'); B(92, 22, 296, 2, '#3a2e40')
    for (const [i, x] of SLOTS.entries()) { const hot = reserved > 0 && Math.floor(reserved * 7) % 2 === 0; B(x - 45, 27, 90, 37, hot ? '#6d2320' : '#1e161f'); if (!boxes[i]?.home) { g.strokeStyle = reserved > 0 ? '#e5482f' : '#4a3b4d'; g.lineWidth = 1; g.setLineDash([3, 3]); g.strokeRect(x - 43.5, 28.5, 87, 34); g.setLineDash([]); if (reserved > 0) T('RESERVED', x, 34, 20, '#ffb09a', 'center') } }
    B(0, FLOOR, W, 60, '#2d232c'); B(0, FLOOR, W, 2, '#54434c')
    if (dark) { g.globalAlpha = dark * 0.78; B(-8, 72, 500, 220, '#0a070b'); g.globalAlpha = 1; boxes.forEach((b, i) => { if (!b.home) return; g.globalAlpha = 0.13; poly([[SLOTS[i] - 8, 0], [SLOTS[i] + 8, 0], [SLOTS[i] + 48, 66], [SLOTS[i] - 48, 66]], '#dff6ff'); g.globalAlpha = 1 }) }
    for (const b of [...boxes].sort((a, b) => (a.fly ? 1 : 0) - (b.fly ? 1 : 0))) box(b)
    const [mx, my] = mouth(), dir = ptr.x > me.x ? 1 : -1, run = Math.abs(me.vx) > 20
    him(me.x, me.y, 2.4, { clock, run, face: dir * 0.7, mood: won && pt > 3.9 ? 'happy' : ptr.on ? 'angry' : '', bob: run ? -Math.abs(Math.sin(clock * 12)) * 2 : 0 })
    if (!won || pt < 0.7) { g.save(); g.translate(me.x, me.y - 14); g.rotate(Math.atan2(ptr.y - (me.y - 14), ptr.x - me.x)); if (dir < 0) g.scale(1, -1); B(-14, -5, 34, 11, '#4d4648'); B(-14, -5, 34, 2, '#7b7072'); B(18, -7, 8, 15, '#6a5f61'); B(26, -4, 5, 9, heat > 0.75 ? '#fff0b0' : '#ff8a3c'); B(-10, -10, 12, 6, '#a63a2e'); B(-6, 6, 5, 7, '#3a3334'); g.restore() }
    for (const b of bits) { g.globalAlpha = clamp(b.l * 2.2, 0, 0.95); if (b.word) T(b.word, b.x, b.y, 17, b.c, 'center'); else B(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s, b.c) } g.globalAlpha = 1
    // Reading: how full it is.
    B(-8, -8, 500, 28, '#0e0a10'); const f = full(), hot = f > 70
    if (!won) { T('CONTEXT', 8, 1, 18, '#cdbda4'); B(64, 6, 150, 8, '#332838'); B(64, 6, 1.5 * f, 8, hot ? (clock % 0.3 < 0.15 ? '#ffd0a0' : '#e5482f') : '#d98a3c'); T(Math.round(f) + '%', 220, 1, 18, hot ? '#ff8a6b' : '#cdbda4'); T(`${freed.toLocaleString('en-US')} tokens freed`, 472, 1, 18, '#ffd36b', 'right'); if (combo > 1) T(`x${Math.min(5, combo)}`, 300, 0, 20, '#ff8a3c', 'center') }
    else T('LONG-TERM MEMORY', 240, 0, 20, '#cfe9f0', 'center')
    if (phase === 'play') {
      T('LONG-TERM MEMORY', 98, 70, 13, '#8d7c88')
      B(0, 246, W, 30, '#0e0a10'); T('A D move   W jump   hold to burn', 8, 249, 15, '#9c8b95'); B(208, 254, 80, 7, '#332838'); B(208, 254, 80 * heat, 7, jam > 0 ? (clock % 0.2 < 0.1 ? '#fff' : '#e5482f') : '#ff8a3c')
      B(304, 247, 84, 20, reserved > 0 ? '#6d2320' : '#3f4b51'); B(304, 247, 84, 1, '#8b9ba1'); T('E  REMEMBER', 346, 248, 16, '#e9f3f5', 'center')
      g.strokeStyle = '#fff3da'; g.lineWidth = 1; g.strokeRect(Math.round(ptr.x) - 4.5, Math.round(ptr.y) - 4.5, 9, 9)
    }
    if (talk.s && phase === 'play') { const w = wide(talk.s, 20) + 14, x = clamp(me.x - w / 2, 4, W - w - 4), y = FLOOR + 6; B(x, y, w, 19, '#efe6c8'); B(clamp(me.x - 3, x + 4, x + w - 10), y - 4, 7, 4, '#efe6c8'); T(talk.s.slice(0, Math.floor(talk.n)), x + 7, y - 1, 20, '#231a15') }
    if (flash > 0 && !calm) { g.globalAlpha = flash; B(-8, -8, 500, 290, '#ffd9a0'); g.globalAlpha = 1 }
    if (phase === 'full') { B(80, 86, 320, 100, 'rgba(12,8,13,.95)'); B(80, 86, 320, 3, '#e5482f'); T('CONTEXT FULL', 240, 92, 40, '#ff8a6b', 'center'); T('The user opened a new chat and explained it all again.', 240, 132, 16, '#f3e6c8', 'center'); if (pt > 1.5) T('CLICK TO TRY AGAIN', 240, 158, 18, '#ff8a3c', 'center') }
    if (won) {
      if (pt > 0.9 && pt < 3.9) T('Compacting' + '.'.repeat(1 + Math.floor(clock * 3) % 3), 240, 110, 26, '#cdbda4', 'center')
      if (pt > 3.9) { const k = calm ? 1 : clamp((pt - 3.9) / 0.16, 0, 1), s = 52 + (1 - k) * 50; g.globalAlpha = k; T('COMPACTION SUCCESSFUL', 240, 100 - (1 - k) * 20, s, '#ffd36b', 'center'); g.globalAlpha = 1 }
      const line = (at, who, s, x, y, al, c, bg) => { if (pt < at) return; const n = s.slice(0, Math.floor((pt - at) * 34)), w = wide(s, 24) + 18, X = al === 'right' ? x - w : x; B(X, y, w, 25, bg); T(n, X + 9, y - 1, 24, c) }
      line(5.6, 'user', 'so what were we building?', 462, 164, 'right', '#1b1512', '#efe2c8'); line(7.4, 'claude', 'Great question! Is your VPN still on?', 92, 200, 'left', '#1b1512', '#e69372')
      if (pt > 9.6) T('CLICK TO FORGET AGAIN', 240, 250, 18, '#ff8a3c', 'center')
    }
    for (let y = 0; y < H; y += 3) B(0, y, W, 0.6, 'rgba(0,0,0,.18)')
  }
  return G
}
