{
const $ = id => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
// What this player has done, and which parts of the game they have been shown.
const me = { wins: [0, 0, 0], seen: {}, ...store.get('shipit.career', {}) }
let G = store.get('shipit.run', null)
if (G?.v !== 2) G = null
let deck = 'standard', level = 0, busy = false, fast = false, sound = true, fresh = true, help = false

const save = () => { store.set('shipit.run', G); store.set('shipit.career', me) }
const wait = ms => new Promise(r => setTimeout(r, fast || calm ? ms / 5 : ms))
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : (Math.round(n * 10) / 10).toLocaleString('en-US')
const SHAPE = ['●', '■', '▲', '◆']

// ---------- sound: square waves, like the machine it lives in
let ac
function beep(f, len = 0.08, type = 'square', vol = 0.05, slide = 0, at = 0) {
  if (!sound) return
  try {
    ac ||= new AudioContext()
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at
    o.type = type; o.frequency.setValueAtTime(f, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + len)
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len)
  } catch {}
}
const tune = (notes, gap = 0.08) => notes.forEach((n, i) => beep(n, 0.14, 'square', 0.05, 0, i * gap))

// ---------- chunky square particles
const cv = $('fx'), cx = cv.getContext('2d')
let bits = [], running = false
function burst(x, y, n, colors, power = 6) {
  if (calm) return
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, s = Math.random() * power + 1
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - power / 2, life: 30 + Math.random() * 35, size: 4 + 4 * Math.floor(Math.random() * 3), c: colors[i % colors.length] })
  }
  if (!running) { running = true; cv.width = innerWidth; cv.height = innerHeight; requestAnimationFrame(tick) }
}
function tick() {
  cx.clearRect(0, 0, cv.width, cv.height)
  bits = bits.filter(b => b.life-- > 0)
  for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += 0.28; cx.fillStyle = b.c; cx.fillRect(Math.round(b.x / 4) * 4, Math.round(b.y / 4) * 4, b.size, b.size) }
  bits.length ? requestAnimationFrame(tick) : (running = false, cx.clearRect(0, 0, cv.width, cv.height))
}
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }
const PARTY = ['#ff5a3c', '#ffd23f', '#4aa8ff', '#5cd67c', '#fff6e0']
function replay(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls) }
function float(el, text, big) {
  if (!el) return
  const [x, y] = mid(el), f = document.createElement('div')
  f.className = 'float' + (big ? ' big' : ''); f.textContent = text; f.style.left = x + 'px'; f.style.top = y - 30 + 'px'
  document.body.append(f); setTimeout(() => f.remove(), 750)
}
function banner(text, sub = '') { const b = $('banner'); b.innerHTML = `<div>${text}</div><small>${sub}</small>`; replay(b, 'on'); setTimeout(() => b.classList.remove('on'), 1300) }

// ---------- what to explain right now
const guided = () => !me.seen.basics
const showsKeys = () => me.seen.basics
const showsMash = () => me.seen.mash || (me.seen.basics && G.round === 2)
function coach() {
  if (guided()) {
    const pair = evaluate(G.sel.map(i => cardOf(G, i))).id === 'pair'
    if (G.left === 4 && G.discards === 3) return pair ? ['That is a pair. Your score is points × mult. Press Play hand.', '#play'] : ['Matching cards score. Tap the two 9s.', '.nine']
    if (G.discards === 3) return [`Reach ${G.target} before you run out of hands. To swap cards you don't want, tap them and press Discard.`, G.sel.length ? '#discard' : '']
    return ['Bigger matches score more, like three of a kind or five of one colour. Stuck? Press Hint.', '#hint']
  }
  if (!me.seen.code) return ['New: your coding makes you stronger. Try Tests pass.', '.key.tests']
  if (showsMash() && !me.seen.mash) return ['New: +1 boosts your next hand. You get 5 each round, so stack them on a good one.', '#mash']
  return null
}

// ---------- drawing
const face = c => `<span class="disk" style="--c:${SUITS[c.s].c}"><span class="lab"><span class="num">${rankName(c.r)}</span><em style="color:${SUITS[c.s].c}">${SHAPE[c.s]}</em>${c.up ? `<i>+${c.up * 25}</i>` : ''}</span></span>`
const roundNo = () => G.sprint * 3 + G.round + 1
function track() {
  if (!G) return ''
  const now = roundNo() - 1
  return [0, 1, 2].flatMap(s => ['lint', 'ci', G.bosses[s]].map((f, r) => {
    const at = s * 3 + r, done = at < now || (at === now && G.screen !== 'play' && G.screen !== 'over')
    return `<i class="${done ? 'done' : at === now ? 'now' : ''} ${r === 0 && s ? 'gap' : ''}" title="Round ${at + 1}: ${FOES[f][0]}">${sprite(f, FOES[f][0])}</i>`
  })).join('')
}
function titleHTML() {
  const won = me.wins.some(Boolean), box = (k, id, o, on) => `<button class="box" data-${k}="${id}" aria-pressed="${on}"><b>${o.name}</b>${o.text}</button>`
  return `<div id="parade">${['duck', 'cat'].map(s => `<div>${sprite(s)}</div>`).join('')}<div class="boss">${sprite('legacy')}</div>${['raccoon', 'manager'].map(s => `<div>${sprite(s)}</div>`).join('')}</div>
  <h2 class="t">Ship It</h2><p class="mid">A card game that gets easier the more you ship.</p>
  ${won ? `<div class="cols">${LEVELS.map((l, i) => box('level', i, l, level === i)).join('')}</div><div class="cols">${Object.entries(DECKS).map(([id, d]) => box('deck', id, d, deck === id)).join('')}</div>` : ''}
  <button class="go wide" id="start">Play</button>`
}
function calc() {
  if (!G.sel.length) return ['Your hand', 'Tap cards to select up to 5', 0, 0]
  const { id, scoring } = evaluate(G.sel.map(i => cardOf(G, i))), [p, h] = handBase(G, id)
  return [HANDS[id][0], HANDS[id][1], p + scoring.reduce((a, c) => a + cardPower(c), 0), h + (G.mash * 3)]
}
function playHTML() {
  const [name, rule] = FOES[G.foe], why = G.rule && FOES[G.rule][1], [n, sub, p, h] = calc(), tip = coach()
  return `<div id="stage"><div id="foe">${sprite(G.foe, name)}</div><div><h2>${name}</h2>${why ? `<p class="rule">${why}</p>` : ''}
    <div id="goal"><div id="fill" style="width:${Math.min(100, 100 * G.score / G.target)}%"></div><b><span id="score">${fmt(G.score)}</span><span>Goal ${fmt(G.target)}</span></b></div></div></div>
  ${tip ? `<p id="coach">${tip[0]}</p>` : ''}
  ${G.helpers.length ? `<div id="helpers">${G.helpers.map((d, i) => `<button class="helper ${i === G.asleep ? 'zzz' : ''}" data-h="${i}">${sprite(d.id)}<span><b>${HELPERS[d.id][0]}</b><small>${i === G.asleep ? 'Asleep this hand' : HELPERS[d.id][1]}</small></span></button>`).join('')}</div>` : ''}
  <div id="hand">${G.hand.map((id, i) => { const k = cardOf(G, id); return `<button class="card ${fresh ? 'deal' : ''} ${G.link?.includes(id) ? 'link' : ''} ${k.r === 9 ? 'nine' : ''}" style="animation-delay:${i * 40}ms" data-card="${id}" aria-pressed="${G.sel.includes(id)}" aria-label="${rankName(k.r)}, ${SUITS[k.s].name}">${face(k)}</button>` }).join('')}</div>
  <div id="calc"><div class="n"><b id="hname">${n}</b><small id="hsub">${sub}</small></div><div class="p"><span class="num" id="pw">${fmt(p)}</span><small>points</small></div><span class="num">×</span><div class="h"><span class="num" id="hy">${fmt(h)}</span><small>mult</small></div><span class="num">=</span><div class="e"><span class="num" id="eq">${fmt(p * h)}</span><small>score</small></div></div>
  <div id="acts"><button class="go" id="play" ${G.sel.length ? '' : 'disabled'}>Play hand<small>${G.left} left</small></button>
    ${showsMash() ? `<button class="go think" id="mash" ${G.charges && G.mash < 5 ? '' : 'disabled'}>+1<small>${G.charges} left</small></button>` : ''}
    <button class="go alt" id="discard" ${G.sel.length && G.discards ? '' : 'disabled'}>Discard<small>${G.discards} left</small></button>
    <button class="go plain" id="hint">Hint</button></div>`
}
const offers = () => `<div class="cols">${G.pack.map((o, i) => { const [n, t] = describe(o); return `<button class="box" data-take="${i}">${sprite(o.helper || o.up)}<b>${n}</b>${t}</button>` }).join('')}</div>`
const pickHTML = () => `<h2 class="t">${G.screen === 'shop' ? 'Round won' : 'Task done'}</h2><p class="mid">${G.helpers.length ? 'Pick one to keep.' : 'Pick a helper. It works on every hand you play from now on.'}</p>${offers()}`
function endHTML(won) {
  return `<div style="width:min(200px,45%);margin:auto">${sprite(won ? 'duck' : G.foe)}</div><h2 class="t">${won ? 'Shipped' : 'So close'}</h2>
  <p class="mid">${won ? 'You beat all 9 rounds.' + (me.wins.reduce((a, b) => a + b) === 1 ? ' New decks and harder levels are open.' : '') : `${FOES[G.foe][0]} stopped you in round ${roundNo()}, with ${fmt(G.score)} of ${fmt(G.target)}.`} ${G.best ? `Your best hand was a ${HANDS[G.bestHand][0].toLowerCase()} for ${fmt(G.best)}.` : ''}</p><button class="go wide" id="again">Play again</button>`
}
function helpHTML() {
  return `<div id="pack" role="dialog" aria-label="How to play"><div class="how"><h2>How to play</h2>
  <p>Select up to 5 cards and play them. Reach the goal before you run out of hands. Better matches score more.</p>
  <table>${Object.entries(HANDS).reverse().map(([id, h]) => { const l = (G?.lv[id] || 1) - 1; return `<tr><td><b>${h[0]}</b><small>${h[1]}</small></td><td class="ex ${id === 'flush' || id === 'sflush' ? 'one' : ''}">${h[2].split(' ').map(x => `<i>${x}</i>`).join('')}</td><td class="val">${h[3] + h[5] * l} × ${h[4] + h[6] * l}</td></tr>` }).join('')}</table>
  <p>Matching cards add their number to the points. J, Q and K are worth 10, and A is 11.</p><button class="go wide" id="close">Got it</button></div></div>`
}
function render() {
  const s = $('screen'), at = !G ? 'title' : G.pack ? 'pick' : G.screen
  s.innerHTML = at === 'title' ? titleHTML() : at === 'play' ? playHTML() : at === 'pick' ? pickHTML() : endHTML(at === 'won')
  if (help) s.insertAdjacentHTML('beforeend', helpHTML())
  const hi = at === 'play' && !help && coach()?.[1]
  if (hi) document.querySelectorAll(hi).forEach(el => el.getAttribute('aria-pressed') !== 'true' && el.classList.add('look'))
  $('track').innerHTML = track(); $('quit').hidden = !G
  $('where').textContent = G ? `Round ${roundNo()} of 9` : ''
  const live = at === 'play' && !help
  $('keys').hidden = at !== 'play' || !showsKeys()
  $('keys').innerHTML = `<p>Pretend you did this in Claude Code. Later, the real thing will press these.</p>` + [['tests', 'Tests pass', '2 cards gain 25 points'], ['task', 'Task done', 'Pick a bonus'], ['pr', 'PR merged', 'Your usual hand gets stronger']]
    .map(([k, a, b]) => `<button class="key ${k} ${hi === '.key.' + k ? 'look' : ''}" data-ev="${k}" ${live && !(k === 'pr' ? G.prUsed : G.used[k]) ? '' : 'disabled'}>${a}<small>${(k === 'pr' ? G?.prUsed : G?.used[k]) ? (k === 'pr' ? 'Back after the boss' : 'Back next round') : b}</small></button>`).join('')
  fresh = false
  save()
}

// ---------- what happens
async function play() {
  if (busy || !G.sel.length || G.pack) return
  busy = true; fast = false
  const cards = G.hand.filter(i => G.sel.includes(i)).map(i => cardOf(G, i)), res = scoreHand(G, cards), [p0, h0] = handBase(G, res.id)
  const show = (p, h) => { $('pw').textContent = fmt(p); $('hy').textContent = fmt(h); $('eq').textContent = fmt(p * h) }
  document.querySelectorAll('#acts button,#keys button').forEach(b => b.disabled = true)
  document.querySelectorAll('.look').forEach(b => b.classList.remove('look'))
  document.querySelectorAll('.card').forEach(b => b.classList.toggle('off', !G.sel.includes(+b.dataset.card)))
  show(p0, h0); beep(180, 0.15, 'sawtooth', 0.05, 200); await wait(400)
  let note = 0
  for (const s of res.steps) {
    const el = s.card ? document.querySelector(`[data-card="${s.card}"] .disk`) : s.mash ? $('mash') : document.querySelector(`[data-h="${s.helper}"]`)
    replay(el, 'pop'); float(el, s.text, s.big)
    show(s.power, s.hype)
    replay(s.card ? $('pw').parentNode : $('hy').parentNode, 'bump')
    beep(262 * 2 ** (Math.min(note++, 22) / 12), 0.09)
    if (el) burst(...mid(el), s.big ? 34 : 9, s.big ? PARTY : ['#ffd23f', '#fff6e0'], s.big ? 9 : 5)
    if (s.big) { replay($('screen'), 'shake'); beep(90, 0.25, 'sawtooth', 0.07, -50) }
    if (s.hype >= 20) $('hy').parentNode.classList.add('fire')
    await wait(s.big ? 420 : 280)
  }
  const share = res.total / G.target, foe = $('foe')
  await wait(250)
  float(foe, fmt(res.total), true); replay(foe, 'hit'); if (share > 0.25) replay($('screen'), share > 0.6 ? 'quake' : 'shake')
  burst(...mid(foe), Math.min(160, 12 + share * 110), PARTY, 6 + Math.min(9, share * 6))
  beep(120, 0.4, 'sawtooth', 0.09, -80); beep(700, 0.2, 'square', 0.04, -500)
  $('score').textContent = fmt(G.score + res.total); $('fill').style.width = Math.min(100, 100 * (G.score + res.total) / G.target) + '%'
  await wait(800)
  if (G.mash) me.seen.mash = 1
  const end = settle(G, res)
  if (end === 'win') {
    me.seen.basics = 1
    if (roundNo() === 9) { G.screen = 'won'; me.wins[G.level]++ } else { G.screen = 'shop'; G.pack = offer(G) }
    party('Round won'); await wait(1400)
  } else if (end === 'lose') tune([330, 277, 220, 165], 0.16)
  $('banner').classList.remove('on')
  busy = false; fresh = true; render()
}
function party(a, b) {
  banner(a, b); tune([523, 659, 784, 1047, 1319])
  for (let i = 0; i < 6; i++) setTimeout(() => burst(innerWidth * (0.1 + 0.16 * i), innerHeight * 0.45, 20, PARTY, 10), i * 90)
}
const EVENTS = {
  task() { G.pack = offer(G); tune([392, 523, 659]) },
  tests() {
    const ids = testsPass(G); tune([523, 784])
    return () => ids.forEach(id => { const el = document.querySelector(`[data-card="${id}"] .disk`); replay(el, 'pop'); float(el, '+25', true); if (el) burst(...mid(el), 26, ['#5cd67c', '#fff6e0'], 7) })
  },
  pr() { const id = mergePR(G); return () => { party('Merged', `Every ${HANDS[id][0].toLowerCase()} now scores more`); replay($('screen'), 'quake') } },
}
function begin() { G = newRun(deck, level); if (guided()) teachHand(G); fresh = true; tune([262, 392, 523]) }
document.addEventListener('pointerdown', () => { if (busy) fast = true })
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return
  const d = b.dataset
  if (b.id === 'sound') { sound = !sound; b.textContent = sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', sound); return }
  if (busy) return
  if (d.card) { const ok = toggle(G, +d.card); beep(ok ? (G.sel.includes(+d.card) ? 520 : 390) : 140, 0.05); if (ok) { render(); document.querySelector(`[data-card="${d.card}"]`)?.focus({ preventScroll: true }) } return }
  if (d.h) { const [n, t] = HELPERS[G.helpers[d.h].id]; $('hname').textContent = n; $('hsub').textContent = t; beep(600, 0.05); return }
  if (b.id === 'play') return void play()
  if (b.id === 'mash') {
    G.mash++; G.charges--; beep(330 * 1.25 ** G.mash, 0.12)
    render(); const m = $('mash'); replay(m, 'pop'); float(m, G.mash === 5 ? 'Ultrathink ×2' : '+3', G.mash === 5); burst(...mid(m), G.mash * 14, G.mash === 5 ? PARTY : ['#ffd23f', '#ff5a3c'], 4 + G.mash)
    if (G.mash === 5) { replay($('screen'), 'quake'); tune([659, 880, 1109, 1319]) }
    return
  }
  if (d.ev) { me.seen.code = 1; if (d.ev !== 'pr') G.used[d.ev] = 1; const after = EVENTS[d.ev](); render(); after?.(); return }
  if (b.id === 'discard') { refactor(G); beep(300, 0.15, 'triangle', 0.08, -150); fresh = true }
  else if (b.id === 'hint') { G.sel = bestHand(G).ids; beep(660, 0.08) }
  else if (d.take) { take(G, G.pack[d.take]); G.pack = null; tune([523, 659, 880]); if (G.screen === 'shop') { nextRound(G); fresh = true } }
  else if (d.deck) deck = d.deck
  else if (d.level) level = +d.level
  else if (b.id === 'start') begin()
  else if (b.id === 'again') me.wins.some(Boolean) ? G = null : begin()
  else if (b.id === 'quit') G = null
  else if (b.id === 'how') help = !help
  else if (b.id === 'close') help = false
  else return
  render()
  if (help) $('close').focus({ preventScroll: true })
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && help) { help = false; return render() }
  if (busy || help || G?.screen !== 'play' || G.pack || e.metaKey || e.ctrlKey || e.altKey) return
  const n = +e.key
  if (n >= 1 && n <= 8) document.querySelectorAll('.card')[n - 1]?.click()
  else if (e.key === 'Enter' && (e.target.tagName !== 'BUTTON' || e.target.dataset.card)) { e.preventDefault(); $('play')?.click() }
  else if (e.key === 'd') $('discard')?.click()
  else if (e.key === 'h') $('hint')?.click()
  else if (e.key === '+' || e.key === '=') $('mash')?.click()
})
render()
}
