// Ship It: the rules, with no drawing in them. Loaded by index.html and by rules.test.js.
const SUITS = [{ name: 'red', c: '#ff5a3c' }, { name: 'blue', c: '#3a8fe8' }, { name: 'yellow', c: '#f2b41c' }, { name: 'green', c: '#3fa86a' }]
const rankName = r => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[r] || String(r)
const cardPower = c => (c.r === 14 ? 11 : Math.min(c.r, 10)) + c.up * 25

// id: name, how to make it, an example, points, mult, and what one level adds to each
const HANDS = {
  five: ['Five of a kind', '5 of the same number', '9 9 9 9 9', 120, 12, 35, 3],
  sflush: ['Straight flush', '5 in a row, all one colour', '5 6 7 8 9', 100, 8, 40, 4],
  four: ['Four of a kind', '4 of the same number', '9 9 9 9', 60, 7, 30, 3],
  full: ['Full house', '3 of one number, 2 of another', '9 9 9 4 4', 40, 4, 25, 2],
  flush: ['Flush', '5 of one colour', '2 5 8 J K', 35, 4, 15, 2],
  straight: ['Straight', '5 numbers in a row', '5 6 7 8 9', 30, 4, 30, 3],
  three: ['Three of a kind', '3 of the same number', '9 9 9', 30, 3, 20, 2],
  twopair: ['Two pair', '2 pairs', '9 9 4 4', 20, 2, 20, 1],
  pair: ['Pair', '2 of the same number', '9 9', 10, 2, 15, 1],
  high: ['High card', 'No match, only your highest card counts', 'K', 5, 1, 10, 1],
}
const HELPERS = {
  duck: ['Duck', '+4 mult on every hand'],
  raccoon: ['Raccoon', '+30 points for each discard you have left'],
  pancakes: ['Pancakes', 'Your first matching card counts twice'],
  coffee: ['Coffee', 'Doubles mult on your last hand of the round'],
  cat: ['Cat', 'Adds 0 to 15 mult, at random'],
  micro: ['Small crew', '+12 mult when you play 3 cards or fewer'],
  manager: ['Robot', '+25 points for each J, Q or K that matches'],
  monolith: ['Server', 'Triples mult on a flush'],
  streak: ['Green light', '+3 mult for each time your tests have passed'],
}
const FOES = {
  lint: ['Lint'], ci: ['Slow build'],
  flaky: ['Flaky test', 'One helper is asleep each hand'],
  conflict: ['Merge conflict', 'Two cards are stuck together'],
  friday: ['Friday deploy', 'You get one fewer hand'],
  leak: ['Memory leak', 'You hold one fewer card after each hand'],
  legacy: ['Legacy code', 'Playing the same kind of hand twice in a row counts half'],
}
const LEVELS = [
  { name: 'Normal', text: 'Only bosses have a special rule', x: 1, steep: 1 },
  { name: 'Hard', text: 'Higher goals, more special rules', x: 1.4, steep: 1.3 },
  { name: 'Legacy', text: 'Goals climb fast, so you need to ship', x: 1.8, steep: 1.9 },
]
const DECKS = {
  standard: { name: 'Standard', text: 'Nothing extra' },
  careful: { name: 'Careful', text: '1 extra discard each round' },
  boost: { name: 'Boost', text: '2 extra +1s each round' },
}
const TARGETS = [[120, 250, 400], [600, 900, 1400], [2000, 2800, 4000]]

const pickOne = (a, rnd) => a[Math.floor(rnd() * a.length)]
function shuffle(a, rnd) {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

function newRun(deck = 'standard', level = 0, rnd = Math.random) {
  const G = { v: 2, screen: 'play', deckId: deck, level, sprint: 0, round: 0, nextId: 1, deck: [], lv: {}, streak: 0, helpers: [],
    bosses: shuffle(['flaky', 'conflict', 'friday', 'leak'], rnd).slice(0, 2).concat('legacy'), prUsed: false, best: 0, bestHand: '', plays: {} }
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) G.deck.push({ id: G.nextId++, r, s, up: 0 })
  startRound(G, rnd)
  return G
}
function startRound(G, rnd = Math.random) {
  G.foe = ['lint', 'ci', G.bosses[G.sprint]][G.round]
  G.rule = G.round === 2 ? G.foe : G.round === 1 && G.level > 0 ? pickOne(['flaky', 'conflict', 'friday', 'leak'], rnd) : null
  G.target = Math.round(TARGETS[G.sprint][G.round] * LEVELS[G.level].x * LEVELS[G.level].steep ** G.sprint / 10) * 10
  G.score = 0; G.last = null; G.size = 8; G.mash = 0; G.sel = []; G.hand = []; G.used = {}
  G.left = 4 - (G.rule === 'friday' ? 1 : 0)
  G.discards = 3 + (G.deckId === 'careful' ? 1 : 0)
  G.charges = G.deckId === 'boost' ? 7 : 5
  G.pile = shuffle(G.deck.map(c => c.id), rnd)
  G.screen = 'play'
  draw(G, rnd)
}
/** The guided first hand: a pair of 9s and nothing better. */
function teachHand(G) {
  const want = [[13, 0], [11, 1], [9, 2], [9, 0], [7, 3], [5, 1], [4, 2], [2, 3]].map(([r, s]) => G.deck.find(c => c.r === r && c.s === s).id)
  G.pile = [...G.pile, ...G.hand].filter(i => !want.includes(i)); G.hand = want
}
const cardOf = (G, id) => G.deck.find(c => c.id === id)
function draw(G, rnd = Math.random) {
  while (G.hand.length < G.size && G.pile.length) G.hand.push(G.pile.pop())
  G.hand.sort((a, b) => { const x = cardOf(G, a), y = cardOf(G, b); return y.r - x.r || x.s - y.s })
  G.link = G.rule === 'conflict' && G.hand.length > 1 ? shuffle(G.hand, rnd).slice(0, 2) : null
  G.asleep = G.rule === 'flaky' && G.helpers.length ? Math.floor(rnd() * G.helpers.length) : -1
}
function toggle(G, id) {
  const ids = G.link && G.link.includes(id) ? G.link : [id]
  if (G.sel.includes(id)) G.sel = G.sel.filter(x => !ids.includes(x))
  else if (G.sel.length + ids.length <= 5) G.sel = [...G.sel, ...ids]
  else return false
  return true
}

function evaluate(cards) {
  const ok = cards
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
  const [, , , p, h, pp, hh] = HANDS[id], up = (G.lv[id] || 1) - 1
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
  const awake = d => G.helpers.some((o, i) => o.id === d && i !== G.asleep)
  const at = d => ({ helper: G.helpers.findIndex(o => o.id === d) })
  const order = cards.filter(c => scoring.includes(c))
  order.forEach((c, i) => {
    for (let k = 0; k < (i === 0 && awake('pancakes') ? 2 : 1); k++) {
      if (k) add(at('pancakes'), 'Again!')
      add({ card: c.id }, `+${cardPower(c)}`, cardPower(c))
      if (c.r > 10 && c.r < 14 && awake('manager')) add(at('manager'), '+25', 25)
    }
  })
  G.helpers.forEach((d, i) => {
    const me = { helper: i }
    if (i === G.asleep) return steps.push({ ...me, text: 'Zzz', power, hype })
    if (d.id === 'duck') add(me, '+4', 0, 4)
    if (d.id === 'coffee' && G.left === 1) add(me, '×2', 0, 0, 2)
    if (d.id === 'cat') { const n = Math.floor(rnd() * 16); add(me, `+${n}`, 0, n) }
    if (d.id === 'streak' && G.streak) add(me, `+${G.streak * 3}`, 0, G.streak * 3)
    if (d.id === 'raccoon' && G.discards) add(me, `+${G.discards * 30}`, G.discards * 30)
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
  G.last = res.id; G.mash = 0; G.left--
  G.hand = G.hand.filter(id => !G.sel.includes(id)); G.sel = []
  if (G.rule === 'leak') G.size = Math.max(5, G.size - 1)
  if (G.score >= G.target) return 'win'
  if (G.left <= 0) { G.screen = 'over'; return 'lose' }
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
function nextRound(G, rnd = Math.random) {
  if (++G.round > 2) { G.round = 0; G.sprint++; G.prUsed = false }
  startRound(G, rnd)
}
/** The strongest hand on the table, for Hint. */
function bestHand(G) {
  let best = null
  for (let m = 1; m < 1 << G.hand.length; m++) {
    const ids = G.hand.filter((_, i) => m >> i & 1)
    if (ids.length > 5 || (G.link && G.link.filter(i => ids.includes(i)).length === 1)) continue
    const cards = ids.map(i => cardOf(G, i)), { id, scoring } = evaluate(cards), [p, h] = handBase(G, id)
    const n = (p + scoring.reduce((a, c) => a + cardPower(c), 0)) * h - ids.length * 0.01
    if (!best || n > best.n) best = { ids, id, n }
  }
  return best
}

/** Three things to pick from after a round, or when a task is done. */
function offer(G, rnd = Math.random) {
  const free = Object.keys(HELPERS).filter(d => !G.helpers.some(o => o.id === d))
  if (!G.helpers.length) return ['duck', 'raccoon', 'pancakes'].map(helper => ({ helper }))
  const ups = shuffle(['docs', 'cherry', 'prune'], rnd).map(up => up === 'docs' ? { up, hand: pickOne(Object.keys(G.plays).length ? Object.keys(G.plays) : ['pair'], rnd) } : { up })
  const room = G.helpers.length < 5 ? 2 : 0
  return [...shuffle(free, rnd).slice(0, room).map(helper => ({ helper })), ...ups].slice(0, 3)
}
function describe(o) {
  if (o.helper) return HELPERS[o.helper]
  if (o.up === 'docs') { const h = HANDS[o.hand]; return [`Better ${h[0].toLowerCase()}`, `+${h[5]} points and +${h[6]} mult every time you play one`] }
  return o.up === 'cherry' ? ['Copy a card', 'Adds 2 copies of your best card'] : ['Trim the deck', 'Removes your 4 lowest cards']
}
function take(G, o) {
  const byPower = [...G.deck].sort((a, b) => cardPower(b) - cardPower(a) || b.r - a.r)
  if (o.helper) G.helpers.push({ id: o.helper })
  else if (o.up === 'docs') G.lv[o.hand] = (G.lv[o.hand] || 1) + 1
  else if (o.up === 'cherry') for (let i = 0; i < 2; i++) { const c = { ...byPower[0], id: G.nextId++ }; G.deck.push(c); G.pile.push(c.id) }
  else {
    const gone = byPower.filter(c => !G.hand.includes(c.id)).slice(-4).map(c => c.id)
    G.deck = G.deck.filter(c => !gone.includes(c.id)); G.pile = G.pile.filter(i => !gone.includes(i))
  }
}
function testsPass(G, rnd = Math.random) {
  G.streak++
  const ids = shuffle(G.hand, rnd).slice(0, 2)
  ids.forEach(id => cardOf(G, id).up++)
  return ids
}
function mergePR(G) {
  const id = Object.entries(G.plays).sort((a, b) => b[1] - a[1])[0]?.[0] || 'pair'
  G.lv[id] = (G.lv[id] || 1) + 2; G.prUsed = true
  return id
}
if (typeof module !== 'undefined') module.exports = { HANDS, HELPERS, FOES, LEVELS, DECKS, newRun, teachHand, evaluate, scoreHand, settle, refactor, nextRound, bestHand, offer, describe, take, testsPass, mergePR, cardOf, cardPower, toggle }
