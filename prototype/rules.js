// Ship It: the rules, with no drawing in them. Loaded by index.html and by rules.test.js.
const SUITS = [
  { name: 'Frontend', short: 'FE', c: '#ff5a3c' }, { name: 'Backend', short: 'BE', c: '#3a8fe8' },
  { name: 'Data', short: 'DB', c: '#f2b41c' }, { name: 'Infra', short: 'OPS', c: '#3fa86a' },
]
const RANK = { 11: 'JR', 12: 'SR', 13: 'CTO', 14: 'AI' }
const rankName = r => RANK[r] || String(r)
const cardPower = c => (c.bug ? 0 : c.r === 14 ? 11 : Math.min(c.r, 10)) + c.up * 25

// id: name, what makes it, power, hype, power and hype per level
const HANDS = {
  five: ['Five nines', '5 of the same rank', 120, 12, 35, 3],
  sflush: ['Clean deploy', '5 in a row, one team', 100, 8, 40, 4],
  four: ['Quad core', '4 of the same rank', 60, 7, 30, 3],
  full: ['Full stack', '3 of a rank + 2 of a rank', 40, 4, 25, 2],
  flush: ['Monorepo', '5 cards from one team', 35, 4, 15, 2],
  straight: ['Pipeline', '5 ranks in a row', 30, 4, 30, 3],
  three: ['Rule of three', '3 of the same rank', 30, 3, 20, 2],
  twopair: ['Code review', '2 pairs', 20, 2, 20, 1],
  pair: ['Pair programming', '2 of the same rank', 10, 2, 15, 1],
  high: ['Hotfix', 'Anything else', 5, 1, 10, 1],
}

const DAEMONS = {
  duck: { name: 'Rubber duck', cost: 4, text: '+4 hype', joke: 'You explained the bug to it. It already knew.' },
  coffee: { name: 'Fourth coffee', cost: 5, text: '×2 hype on your last deploy of the round', joke: 'Hands shaking. Ship anyway.' },
  cat: { name: 'Keyboard cat', cost: 4, text: '+0 to +15 hype, at random', joke: 'Has commit access.' },
  streak: { name: 'Green streak', cost: 6, text: '+3 hype for each time your tests passed', joke: 'Do not look directly at the build.' },
  raccoon: { name: 'Refactor raccoon', cost: 5, text: '+30 power per refactor you have left', joke: 'Lives in the utils folder.' },
  pancakes: { name: 'Stack overflow', cost: 6, text: 'Your first scoring card scores twice', joke: 'Marked as duplicate.' },
  laptop: { name: 'Works on my machine', cost: 6, text: '×3 hype, but 1 in 4 times it does nothing', joke: 'Then we ship your machine.' },
  goblin: { name: 'Tech debt goblin', cost: 4, text: '+15 hype, 1 less after every deploy', joke: 'Will fix it next sprint.' },
  monolith: { name: 'The monolith', cost: 7, text: '×3 hype on a Monorepo or Clean deploy', joke: 'One repo to rule them all.' },
  micro: { name: 'Microservices', cost: 5, text: '+12 hype when you play 3 cards or fewer', joke: '40 services. 3 users.' },
  manager: { name: 'Standup bot', cost: 5, text: '+25 power for each JR, SR or CTO that scores', joke: 'Any blockers? Any blockers?' },
  intern: { name: 'AI intern', cost: 7, text: '×1.5 hype for each AI card that scores', joke: "You're absolutely right!" },
}

const FOES = {
  lint: { name: 'Lint', line: '412 warnings. 0 errors. Still blocking.' },
  ci: { name: 'CI queue', line: 'Your build is number 38 in line.' },
  flaky: { name: 'Flaky test', line: 'Passed. Failed. Passed. Failed.', rule: 'One random daemon sleeps through each deploy' },
  conflict: { name: 'Merge conflict', line: '<<<<<<< HEAD', rule: 'Two cards are stuck together: pick one, get both' },
  friday: { name: 'Friday deploy', line: "It's 4:58 pm. What could go wrong?", rule: 'One fewer deploy' },
  leak: { name: 'Memory leak', line: 'RAM usage: yes.', rule: 'Your hand shrinks by 1 after each deploy' },
  legacy: { name: 'Legacy codebase', line: 'Last touched in 2009. By you.', rule: 'The same hand twice in a row starts at half strength' },
}

const LEVELS = [
  { name: 'Intern', text: 'Rules only on bosses', x: 1, steep: 1 },
  { name: 'Senior', text: 'Higher targets, and CI rounds get a boss rule too', x: 1.5, steep: 1.4 },
  { name: 'Legacy codebase', text: 'Targets climb fast, and 4 bugs start in your deck', x: 2, steep: 2.2 },
]
const DECKS = {
  starter: { name: 'Hello world', text: 'A plain deck and a rubber duck', daemon: 'duck' },
  fixer: { name: 'Exterminator', text: '+1 refactor every round', daemon: 'raccoon', need: ['bugs', 5, 'Fix 5 bugs'] },
  tester: { name: 'Test driven', text: 'Starts with Green streak and 2 passed runs', daemon: 'streak', need: ['tests', 5, 'Pass tests 5 times'] },
  thinker: { name: 'Overthinker', text: '7 mashes a round, not 5', daemon: 'intern', need: ['mash', 15, 'Mash +1 15 times'] },
}
const THINK = ['', 'medium', 'high', 'xhigh', 'max', 'ultrathink']
const TARGETS = [[250, 400, 600], [900, 1400, 2100], [3000, 4500, 7000]]

const pickOne = (a, rnd) => a[Math.floor(rnd() * a.length)]
function shuffle(a, rnd) {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

function newRun(deck = 'starter', level = 0, rnd = Math.random) {
  const G = { v: 1, screen: 'play', deckId: deck, level, sprint: 0, round: 0, cash: 4, nextId: 1, deck: [], lv: {}, streak: deck === 'tester' ? 2 : 0,
    daemons: [{ id: DECKS[deck].daemon, n: 15 }], bosses: shuffle(['flaky', 'conflict', 'friday', 'leak'], rnd).slice(0, 2).concat('legacy'),
    prUsed: false, best: 0, bestHand: '', plays: {} }
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) G.deck.push({ id: G.nextId++, r, s, up: 0 })
  if (level === 2) addBugs(G, 4)
  startRound(G, rnd)
  return G
}
function addBugs(G, n) { while (n--) G.deck.push({ id: G.nextId++, r: 0, s: 0, up: 0, bug: true }) }

function startRound(G, rnd = Math.random) {
  G.foe = ['lint', 'ci', G.bosses[G.sprint]][G.round]
  G.rule = G.round === 2 ? G.foe : G.round === 1 && G.level > 0 ? pickOne(['flaky', 'conflict', 'friday', 'leak'], rnd) : null
  G.target = Math.round(TARGETS[G.sprint][G.round] * LEVELS[G.level].x * LEVELS[G.level].steep ** G.sprint / 10) * 10
  G.score = 0; G.last = null; G.size = 8; G.mash = 0; G.sel = []; G.hand = []; G.used = {}
  G.plays_ = 4 - (G.rule === 'friday' ? 1 : 0)
  G.discards = 3 + (G.deckId === 'fixer' ? 1 : 0)
  G.charges = G.deckId === 'thinker' ? 7 : 5
  G.pile = shuffle(G.deck.map(c => c.id), rnd)
  G.screen = 'play'
  draw(G, rnd)
}
const cardOf = (G, id) => G.deck.find(c => c.id === id)
function draw(G, rnd = Math.random) {
  while (G.hand.length < G.size && G.pile.length) G.hand.push(G.pile.pop())
  G.hand.sort((a, b) => { const x = cardOf(G, a), y = cardOf(G, b); return y.r - x.r || x.s - y.s })
  G.link = G.rule === 'conflict' && G.hand.length > 1 ? shuffle(G.hand, rnd).slice(0, 2) : null
  G.asleep = G.rule === 'flaky' && G.daemons.length ? Math.floor(rnd() * G.daemons.length) : -1
}
function toggle(G, id) {
  const ids = G.link && G.link.includes(id) ? G.link : [id]
  if (G.sel.includes(id)) G.sel = G.sel.filter(x => !ids.includes(x))
  else if (G.sel.length + ids.length <= 5) G.sel = [...G.sel, ...ids]
  else return false
  return true
}

function evaluate(cards) {
  const ok = cards.filter(c => !c.bug)
  if (!ok.length) return { id: 'high', scoring: [] }
  const by = {}
  for (const c of ok) (by[c.r] ||= []).push(c)
  const groups = Object.values(by).sort((a, b) => b.length - a.length || b[0].r - a[0].r)
  const n = groups.map(g => g.length)
  const flush = ok.length === 5 && ok.every(c => c.s === ok[0].s)
  const rs = [...new Set(ok.map(c => c.r))].sort((a, b) => a - b)
  const straight = rs.length === 5 && (rs[4] - rs[0] === 4 || rs.join() === '2,3,4,5,14')
  if (n[0] === 5) return { id: 'five', scoring: ok }
  if (flush && straight) return { id: 'sflush', scoring: ok }
  if (n[0] === 4) return { id: 'four', scoring: groups[0] }
  if (n[0] === 3 && n[1] === 2) return { id: 'full', scoring: ok }
  if (flush) return { id: 'flush', scoring: ok }
  if (straight) return { id: 'straight', scoring: ok }
  if (n[0] === 3) return { id: 'three', scoring: groups[0] }
  if (n[0] === 2 && n[1] === 2) return { id: 'twopair', scoring: [...groups[0], ...groups[1]] }
  if (n[0] === 2) return { id: 'pair', scoring: groups[0] }
  return { id: 'high', scoring: [ok.reduce((a, b) => (b.r > a.r ? b : a))] }
}
function handBase(G, id) {
  const [, , p, h, pp, hh] = HANDS[id], up = (G.lv[id] || 1) - 1
  const half = G.rule === 'legacy' && G.last === id ? 0.5 : 1
  return [Math.ceil((p + pp * up) * half), Math.ceil((h + hh * up) * half)]
}

/** Every step of a deploy in order, so the page can play them one at a time. */
function scoreHand(G, cards, rnd = Math.random) {
  const { id, scoring } = evaluate(cards)
  let [power, hype] = handBase(G, id)
  const steps = []
  const add = (at, text, p, h, x) => {
    if (p) power += p
    if (h) hype = Math.max(1, hype + h)
    if (x) hype = Math.round(hype * x * 10) / 10
    steps.push({ ...at, text, power, hype, big: !!x })
  }
  const awake = d => G.daemons.some((o, i) => o.id === d && i !== G.asleep)
  const at = d => ({ daemon: G.daemons.findIndex(o => o.id === d) })
  const order = cards.filter(c => scoring.includes(c))
  order.forEach((c, i) => {
    for (let k = 0; k < (i === 0 && awake('pancakes') ? 2 : 1); k++) {
      if (k) add(at('pancakes'), 'Again!')
      add({ card: c.id }, `+${cardPower(c)}`, cardPower(c))
      if (c.r > 10 && c.r < 14 && awake('manager')) add(at('manager'), '+25', 25)
      if (c.r === 14 && awake('intern')) add(at('intern'), '×1.5', 0, 0, 1.5)
    }
  })
  for (const c of cards) if (c.bug) add({ card: c.id }, '−2 hype', 0, -2)
  G.daemons.forEach((d, i) => {
    const me = { daemon: i }
    if (i === G.asleep) return steps.push({ ...me, text: 'Zzz', power, hype })
    if (d.id === 'duck') add(me, '+4', 0, 4)
    if (d.id === 'coffee' && G.plays_ === 1) add(me, '×2', 0, 0, 2)
    if (d.id === 'cat') { const n = Math.floor(rnd() * 16); add(me, `+${n}`, 0, n) }
    if (d.id === 'streak' && G.streak) add(me, `+${G.streak * 3}`, 0, G.streak * 3)
    if (d.id === 'raccoon' && G.discards) add(me, `+${G.discards * 30}`, G.discards * 30)
    if (d.id === 'laptop') rnd() < 0.25 ? add(me, 'Nope') : add(me, '×3', 0, 0, 3)
    if (d.id === 'goblin' && d.n > 0) add(me, `+${d.n}`, 0, d.n)
    if (d.id === 'monolith' && (id === 'flush' || id === 'sflush')) add(me, '×3', 0, 0, 3)
    if (d.id === 'micro' && cards.length <= 3) add(me, '+12', 0, 12)
  })
  if (G.mash) add({ mash: 1 }, `+${G.mash * 3}`, 0, G.mash * 3)
  if (G.mash === 5) add({ mash: 1 }, '×2', 0, 0, 2)
  return { id, steps, total: Math.round(power * hype) }
}

/** After the steps have played: bank the score and deal again. Returns 'win', 'lose' or null. */
function settle(G, res, rnd = Math.random) {
  G.score += res.total
  if (res.total > G.best) { G.best = res.total; G.bestHand = res.id }
  G.plays[res.id] = (G.plays[res.id] || 0) + 1
  G.last = res.id; G.mash = 0; G.plays_--
  G.hand = G.hand.filter(id => !G.sel.includes(id)); G.sel = []
  for (const d of G.daemons) if (d.id === 'goblin') d.n = Math.max(0, d.n - 1)
  if (G.rule === 'leak') G.size = Math.max(5, G.size - 1)
  if (G.score >= G.target) return 'win'
  if (G.plays_ <= 0) { G.screen = 'over'; return 'lose' }
  draw(G, rnd)
  return G.hand.length ? null : (G.screen = 'over', 'lose')
}
function refactor(G, rnd = Math.random) {
  if (!G.discards || !G.sel.length) return false
  G.discards--
  G.hand = G.hand.filter(id => !G.sel.includes(id)); G.sel = []
  draw(G, rnd)
  return true
}
function payout(G) {
  const parts = [[`${G.foe === 'lint' ? 'Lint' : FOES[G.foe].name} cleared`, [4, 5, 8][G.round]], ['Deploys left over', G.plays_], ['Interest', Math.min(5, Math.floor(G.cash / 5))]]
  G.cash += parts.reduce((a, p) => a + p[1], 0)
  return parts
}
function nextRound(G, rnd = Math.random) {
  if (++G.round > 2) { G.round = 0; G.sprint++; G.prUsed = false; addBugs(G, 2) }
  startRound(G, rnd)
}

const EXTRAS = {
  docs: { name: 'Read the docs', cost: 3 },
  prune: { name: 'Delete dead code', cost: 3 },
  cherry: { name: 'Cherry-pick', cost: 4 },
}
function offer(G, n, rnd = Math.random, extras = 0) {
  const free = shuffle(Object.keys(DAEMONS).filter(d => !G.daemons.some(o => o.id === d)), rnd)
  const out = free.slice(0, n).map(id => ({ daemon: id, cost: DAEMONS[id].cost }))
  shuffle(Object.keys(EXTRAS), rnd).slice(0, extras).forEach(id => {
    const o = { extra: id, cost: EXTRAS[id].cost }
    if (id === 'docs') {
      const played = Object.keys(G.plays)
      o.hand = played.length && rnd() < 0.6 ? pickOne(played, rnd) : pickOne(Object.keys(HANDS).slice(2), rnd)
    }
    out.push(o)
  })
  return out
}
function describe(o) {
  if (o.daemon) return { ...DAEMONS[o.daemon], kind: 'Daemon' }
  if (o.extra === 'docs') { const h = HANDS[o.hand]; return { name: 'Read the docs', kind: 'Upgrade', text: `${h[0]} levels up: +${h[4]} power, +${h[5]} hype`, joke: 'Nobody has ever done this.' } }
  if (o.extra === 'prune') return { name: 'Delete dead code', kind: 'Upgrade', text: 'Removes a bug, or your 2 weakest cards', joke: 'The best line is no line.' }
  return { name: 'Cherry-pick', kind: 'Upgrade', text: 'Copies your strongest card, twice', joke: 'git blame will say it was you.' }
}
function take(G, o) {
  if (o.daemon) {
    if (G.daemons.length >= 5) return false
    G.daemons.push({ id: o.daemon, n: 15 })
  } else if (o.extra === 'docs') G.lv[o.hand] = (G.lv[o.hand] || 1) + 1
  else if (o.extra === 'prune') fixBug(G)
  else {
    const best = [...G.deck].sort((a, b) => cardPower(b) - cardPower(a) || b.r - a.r)[0]
    for (let i = 0; i < 2; i++) { const c = { ...best, id: G.nextId++ }; G.deck.push(c); if (G.screen === 'play') G.pile.push(c.id) }
  }
  return true
}
function fixBug(G) {
  const inHand = G.deck.find(c => c.bug && G.hand.includes(c.id))
  const bug = inHand || G.deck.find(c => c.bug)
  const gone = bug ? [bug] : G.deck.filter(c => !G.hand.includes(c.id)).sort((a, b) => cardPower(a) - cardPower(b)).slice(0, 2)
  const ids = gone.map(c => c.id)
  G.deck = G.deck.filter(c => !ids.includes(c.id))
  G.pile = G.pile.filter(i => !ids.includes(i)); G.hand = G.hand.filter(i => !ids.includes(i)); G.sel = G.sel.filter(i => !ids.includes(i))
  if (G.screen === 'play') draw(G)
  return bug ? 'Bug squashed' : '2 weak cards deleted'
}
function testsPass(G, rnd = Math.random) {
  G.streak++
  const ids = shuffle(G.hand.filter(id => !cardOf(G, id).bug), rnd).slice(0, 2)
  ids.forEach(id => cardOf(G, id).up++)
  return ids
}
function mergePR(G) {
  const id = Object.entries(G.plays).sort((a, b) => b[1] - a[1])[0]?.[0] || 'pair'
  G.lv[id] = (G.lv[id] || 1) + 2
  G.prUsed = true
  return id
}
if (typeof module !== 'undefined') module.exports = { HANDS, DAEMONS, newRun, evaluate, scoreHand, settle, refactor, payout, nextRound, offer, take, fixBug, testsPass, mergePR, cardOf, cardPower, toggle, LEVELS, DECKS, describe, addBugs }
