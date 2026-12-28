{
const $ = id => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
let me = store.get('shipit.career', { bugs: 0, tests: 0, mash: 0, prs: 0, wins: [0, 0, 0], best: 0 })
let G = store.get('shipit.run', null)
if (G?.v !== 1) G = null
let deck = 'starter', level = 0, busy = false, fast = false, sound = true, fresh = true

const save = () => { store.set('shipit.run', G); store.set('shipit.career', me) }
const wait = ms => new Promise(r => setTimeout(r, fast || calm ? ms / 5 : ms))
const fmt = n => Math.round(n * 10) / 10 >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : (Math.round(n * 10) / 10).toLocaleString('en-US')
const unlocked = d => !DECKS[d].need || me[DECKS[d].need[0]] >= DECKS[d].need[1]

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

// ---------- drawing
function face(c) {
  if (c.bug) return `<span class="disk" style="--c:#6b6774"><span class="lab">${sprite('bug')}<small>Bug</small></span></span>`
  return `<span class="disk" style="--c:${SUITS[c.s].c}"><span class="lab"><span class="num">${rankName(c.r)}</span><small><span class="long">${SUITS[c.s].name}</span><span class="short">${SUITS[c.s].short}</span></small>${c.up ? `<i>+${c.up * 25}</i>` : ''}</span></span>`
}
function daemonHTML(d, i) {
  const D = DAEMONS[d.id], extra = d.id === 'goblin' ? ` (now +${d.n})` : d.id === 'streak' ? ` (now +${G.streak * 3})` : ''
  return `<button class="daemon ${i === G.asleep && G.screen === 'play' ? 'zzz' : ''}" data-d="${i}" title="${D.text}">${sprite(d.id)}<b>${D.name}</b>${D.text}${extra}</button>`
}
const daemonRow = () => `<div id="daemons">${[0, 1, 2, 3, 4].map(i => G.daemons[i] ? daemonHTML(G.daemons[i], i) : '<div class="slot">Free slot</div>').join('')}</div>`

function track() {
  if (!G || G.screen === 'title') return ''
  return [0, 1, 2].flatMap(s => ['lint', 'ci', G.bosses[s]].map((f, r) => {
    const at = s * 3 + r, now = G.sprint * 3 + G.round, done = at < now || (at === now && G.screen === 'shop') || G.screen === 'won'
    return `<i class="${done ? 'done' : at === now ? 'now' : ''} ${r === 0 && s ? 'gap' : ''}" title="Sprint ${s + 1}: ${FOES[f].name}">${sprite(f, FOES[f].name)}</i>`
  })).join('')
}
function titleHTML() {
  return `<div id="parade">${['duck', 'cat', 'goblin'].map(s => `<div>${sprite(s)}</div>`).join('')}<div class="boss">${sprite('legacy')}</div>${['flaky', 'friday', 'raccoon'].map(s => `<div>${sprite(s)}</div>`).join('')}</div>
  <h2 class="t">Beat the legacy codebase</h2>
  <p class="mid">Play hands of floppy disks to hit each target. Real engineering work makes your deck stronger.</p>
  <div class="cols">${Object.entries(DECKS).map(([id, d]) => `<button class="box" data-deck="${id}" aria-pressed="${deck === id}" ${unlocked(id) ? '' : 'disabled'}><b>${d.name}</b>${unlocked(id) ? d.text : `Locked. ${d.need[2]} (${me[d.need[0]]} so far)`}</button>`).join('')}</div>
  <div class="cols">${LEVELS.map((l, i) => `<button class="box" data-level="${i}" aria-pressed="${level === i}"><b>${l.name}${me.wins[i] ? ` (won ${me.wins[i]})` : ''}</b>${l.text}</button>`).join('')}</div>
  <button class="go" id="start">Start run</button>`
}
function calcNow() {
  if (!G.sel.length) return { name: 'Pick 1 to 5 disks', sub: 'Pairs, runs or one team score more', p: 0, h: 0 }
  const id = evaluate(G.sel.map(i => cardOf(G, i))).id, [p, h] = handBase(G, id)
  return { name: HANDS[id][0], sub: `${HANDS[id][1]}, level ${G.lv[id] || 1}`, p, h }
}
function playHTML() {
  const f = FOES[G.foe], c = calcNow(), rule = G.rule && FOES[G.rule]
  return `<div id="stage"><div id="foe">${sprite(G.foe, f.name)}</div><div><h2>${f.name}</h2><p>${f.line}</p>${rule ? `<p class="rule">${rule.rule}</p>` : ''}
    <div id="goal"><div id="fill" style="width:${Math.min(100, 100 * G.score / G.target)}%"></div><b><span id="score">${fmt(G.score)}</span><span>Goal ${fmt(G.target)}</span></b></div></div></div>
  ${daemonRow()}
  <div id="calc"><div><b id="hname">${c.name}</b><small>${c.sub}</small></div><div class="p"><span class="num" id="pw">${fmt(c.p)}</span><small>power</small></div><span class="num">×</span><div class="h"><span class="num" id="hy">${fmt(c.h)}</span><small>hype</small></div></div>
  <div id="hand">${G.hand.map((id, i) => { const k = cardOf(G, id), on = G.sel.includes(id); return `<button class="card ${fresh ? 'deal' : ''} ${G.link?.includes(id) ? 'link' : ''}" style="animation-delay:${i * 40}ms" data-card="${id}" aria-pressed="${on}" aria-label="${k.bug ? 'Bug' : rankName(k.r) + ' ' + SUITS[k.s].name}">${face(k)}</button>` }).join('')}</div>
  <div id="acts"><button class="go" id="deploy" ${G.sel.length ? '' : 'disabled'}>Deploy<small>${G.plays_} left</small></button>
    <button class="go think" id="mash" ${G.charges && G.mash < 5 ? '' : 'disabled'}>+1<small>${G.mash ? THINK[G.mash] : `${G.charges} left`}</small></button>
    <button class="go alt" id="refactor" ${G.sel.length && G.discards ? '' : 'disabled'}>Refactor<small>${G.discards} left</small></button></div>`
}
function offerHTML(o, i, attr, price) {
  const d = describe(o), full = o.daemon && G.daemons.length >= 5
  return `<button class="box" ${attr}="${i}" ${o.sold || full || (price && G.cash < o.cost) ? 'disabled' : ''}>${sprite(o.daemon || o.extra)}<b>${d.name}</b>${d.text}<em>${d.joke}</em><span class="cost">${o.sold ? 'Installed' : full ? 'No free slot' : price ? '$' + o.cost : 'Take it'}</span></button>`
}
function shopHTML() {
  return `<div class="row"><h2 style="color:var(--sun)">Package registry</h2><span class="num" style="font-size:20px">$${G.cash}</span></div>
  <p>${G.pay.filter(p => p[1]).map(p => `${p[0]} +$${p[1]}`).join(', ')}</p>
  <div class="cols shop">${G.shop.map((o, i) => offerHTML(o, i, 'data-buy', true)).join('')}</div>
  <div class="cols">${G.daemons.map((d, i) => `<button class="mini" style="color:var(--ink);min-height:44px" data-sell="${i}">Uninstall ${DAEMONS[d.id].name}: +$${Math.ceil(DAEMONS[d.id].cost / 2)}</button>`).join('')}</div>
  <div id="acts" style="grid-template-columns:1fr 1fr"><button class="go alt" id="reroll" ${G.cash >= 2 ? '' : 'disabled'}>New offers<small>$2</small></button><button class="go" id="next">Next round<small>${G.round === 2 ? 'Sprint ' + (G.sprint + 2) : G.round === 1 ? 'Boss: ' + FOES[G.bosses[G.sprint]].name : 'CI queue'}</small></button></div>`
}
function endHTML(won) {
  return `<div style="width:min(210px,45%);margin:auto">${sprite(won ? 'streak' : G.foe)}</div><h2 class="t">${won ? 'It works in production' : 'Rolled back'}</h2>
  <p class="mid">${won ? `You beat the legacy codebase on ${LEVELS[G.level].name}. It will be legacy again by Monday.` : `${FOES[G.foe].name} wins. You got ${fmt(G.score)} of ${fmt(G.target)} in sprint ${G.sprint + 1}.`} ${G.best ? `Best deploy: ${fmt(G.best)} with ${HANDS[G.bestHand][0]}.` : ''}</p><button class="go" id="again">${won ? 'Play again' : 'Try again'}</button>`
}
function render() {
  const s = $('screen'), at = G?.screen || 'title'
  s.innerHTML = at === 'title' ? titleHTML() : at === 'play' ? playHTML() : at === 'shop' ? shopHTML() : endHTML(at === 'won')
  if (G?.pack) s.insertAdjacentHTML('beforeend', `<div id="pack"><h2 class="t" style="font-size:clamp(17px,3.6vw,28px)">Task done. Pick one.</h2><div class="cols">${G.pack.map((o, i) => offerHTML(o, i, 'data-take')).join('')}</div><button class="mini" id="skip" style="color:var(--ink);align-self:center;min-height:44px">Skip</button></div>`)
  $('track').innerHTML = track()
  $('quit').hidden = at === 'title'
  const live = at === 'play' && !G.pack, used = G?.used || {}
  const keys = [['task', 'Finish task', 'Pick a card pack'], ['tests', 'Pass tests', '2 disks get +25'], ['bug', 'Fix bug', 'Clean your deck'], ['commit', 'Commit', '+$4'], ['pr', 'Merge PR', '+2 hand levels']]
  $('keys').innerHTML = `<p>Pretend you just did this in Claude Code. Each works once a round, and Merge PR once a sprint.</p>` + keys.map(([k, a, b]) => `<button class="key ${k}" data-ev="${k}" ${live && !(k === 'pr' ? G.prUsed : used[k]) ? '' : 'disabled'}>${a}<small>${b}</small></button>`).join('')
  fresh = false
  save()
}

// ---------- what happens
async function deploy() {
  if (busy || !G.sel.length || G.pack) return
  busy = true; fast = false
  const cards = G.hand.filter(i => G.sel.includes(i)).map(i => cardOf(G, i)), res = scoreHand(G, cards)
  document.querySelectorAll('#acts button,#keys button').forEach(b => b.disabled = true)
  document.querySelectorAll('.card').forEach(b => b.classList.toggle('off', !G.sel.includes(+b.dataset.card)))
  beep(180, 0.15, 'sawtooth', 0.05, 200); await wait(260)
  let note = 0
  for (const s of res.steps) {
    const el = s.card ? document.querySelector(`[data-card="${s.card}"] .disk`) : s.mash ? $('mash') : document.querySelector(`[data-d="${s.daemon}"]`)
    replay(el, 'pop'); float(el, s.text, s.big)
    $('pw').textContent = fmt(s.power); $('hy').textContent = fmt(s.hype)
    replay(s.card ? $('pw').parentNode : $('hy').parentNode, 'bump')
    beep(262 * 2 ** (Math.min(note++, 22) / 12), 0.09)
    if (el) burst(...mid(el), s.big ? 34 : 9, s.big ? PARTY : ['#ffd23f', '#fff6e0'], s.big ? 9 : 5)
    if (s.big) { replay($('screen'), 'shake'); beep(90, 0.25, 'sawtooth', 0.07, -50) }
    if (s.hype >= 20) $('hy').parentNode.classList.add('fire')
    await wait(s.big ? 420 : 250)
  }
  const share = res.total / G.target, foe = $('foe')
  await wait(200)
  float(foe, fmt(res.total), true); replay(foe, 'hit'); replay($('screen'), share > 0.6 ? 'quake' : 'shake')
  burst(...mid(foe), Math.min(160, 20 + share * 110), PARTY, 7 + Math.min(9, share * 6))
  beep(120, 0.4, 'sawtooth', 0.09, -80); beep(700, 0.2, 'square', 0.04, -500)
  $('score').textContent = fmt(G.score + res.total); $('fill').style.width = Math.min(100, 100 * (G.score + res.total) / G.target) + '%'
  await wait(700)
  const end = settle(G, res)
  me.best = Math.max(me.best, res.total)
  if (end === 'win') {
    if (G.sprint === 2 && G.round === 2) { G.screen = 'won'; me.wins[G.level]++; party('Shipped', 'to production') }
    else { party('Shipped', FOES[G.foe].name + ' defeated'); G.pay = payout(G); G.shop = offer(G, 3, Math.random, 2); G.screen = 'shop' }
    await wait(900)
  } else if (end === 'lose') { tune([330, 277, 220, 165], 0.16) }
  busy = false; fresh = true; render()
}
function party(a, b) {
  banner(a, b); tune([523, 659, 784, 1047, 1319])
  for (let i = 0; i < 6; i++) setTimeout(() => burst(innerWidth * (0.1 + 0.16 * i), innerHeight * 0.45, 45, PARTY, 12), i * 90)
}
const EVENTS = {
  task() { G.pack = offer(G, 2, Math.random, 1); tune([392, 523, 659]) },
  tests() {
    const ids = testsPass(G); me.tests++; tune([523, 784])
    return () => ids.forEach(id => { const el = document.querySelector(`[data-card="${id}"] .disk`); replay(el, 'pop'); float(el, '+25', true); if (el) burst(...mid(el), 26, ['#5cd67c', '#fff6e0'], 7) })
  },
  bug() { const t = fixBug(G); me.bugs++; beep(400, 0.25, 'sawtooth', 0.07, -340); return () => { float($('hand'), t, true); burst(...mid($('hand')), 40, ['#ff5a3c', '#b8321f'], 8); replay($('screen'), 'shake') } },
  commit() { G.cash += 4; tune([988, 1319], 0.07); return () => float($('foe'), `+$4 ($${G.cash})`, true) },
  pr() {
    const id = mergePR(G); me.prs++; G.daemons.forEach((_, i) => setTimeout(() => replay(document.querySelector(`[data-d="${i}"]`), 'pop'), 250 + i * 110))
    return () => { party('Merged', `${HANDS[id][0]} is now level ${G.lv[id]}`); replay($('screen'), 'quake') }
  },
}
document.addEventListener('pointerdown', () => { if (busy) fast = true })
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return
  const d = b.dataset
  if (b.id === 'sound') { sound = !sound; b.textContent = sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', sound); return }
  if (busy) return
  if (d.card) { const ok = toggle(G, +d.card); beep(ok ? (G.sel.includes(+d.card) ? 520 : 390) : 140, 0.05); if (ok) { render(); document.querySelector(`[data-card="${d.card}"]`)?.focus({ preventScroll: true }) } return }
  if (d.d) { const D = DAEMONS[G.daemons[d.d].id]; $('hname').textContent = D.name; $('hname').nextElementSibling.textContent = D.text; beep(600, 0.05); return }
  if (b.id === 'deploy') return void deploy()
  if (b.id === 'refactor') { refactor(G); beep(300, 0.15, 'triangle', 0.08, -150); fresh = true }
  else if (b.id === 'mash') {
    G.mash++; G.charges--; me.mash++; beep(330 * 1.25 ** G.mash, 0.12)
    render(); const m = $('mash'); replay(m, 'pop'); float(m, G.mash === 5 ? 'Ultrathink' : '+3', G.mash === 5); burst(...mid(m), G.mash * 14, G.mash === 5 ? PARTY : ['#ffd23f', '#ff5a3c'], 4 + G.mash)
    if (G.mash === 5) { replay($('screen'), 'quake'); tune([659, 880, 1109, 1319]) }
    return
  }
  else if (d.ev) {
    if (d.ev !== 'pr') G.used[d.ev] = 1
    const after = EVENTS[d.ev](); render(); after?.(); return
  }
  else if (d.take) { take(G, G.pack[d.take]); G.pack = null; tune([523, 659, 880]) }
  else if (b.id === 'skip') G.pack = null
  else if (d.buy) { const o = G.shop[d.buy]; if (take(G, o)) { G.cash -= o.cost; o.sold = 1; tune([659, 880]) } }
  else if (d.sell) { const [o] = G.daemons.splice(d.sell, 1); G.cash += Math.ceil(DAEMONS[o.id].cost / 2); beep(500, 0.15, 'square', 0.05, -250) }
  else if (b.id === 'reroll') { G.cash -= 2; G.shop = offer(G, 3, Math.random, 2); beep(440, 0.1) }
  else if (b.id === 'next') { nextRound(G); fresh = true; tune([330, 440]) }
  else if (d.deck) deck = d.deck
  else if (d.level) level = +d.level
  else if (b.id === 'start') { G = newRun(deck, level); fresh = true; tune([262, 392, 523]) }
  else if (b.id === 'again' || b.id === 'quit') G = null
  else return
  render()
})
document.addEventListener('keydown', e => {
  if (G?.screen !== 'play' || G.pack || e.metaKey || e.ctrlKey || e.altKey) return
  const n = +e.key
  if (n >= 1 && n <= 8) document.querySelectorAll('.card')[n - 1]?.click()
  else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' || e.key === 'd') $('deploy')?.click()
  else if (e.key === 'r') $('refactor')?.click()
  else if (e.key === '+' || e.key === '=') $('mash')?.click()
})
render()
}
