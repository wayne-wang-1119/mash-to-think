// node prototype/rules.test.js      every level, or add 0, 1 or 2 for one of them
const assert = require('assert')
const R = require('./rules.js')
const c = (r, s = 0) => ({ id: r * 10 + s, r, s, up: 0 })
const is = (id, ...cards) => assert.strictEqual(R.evaluate(cards).id, id)
is('high', c(2), c(9, 1)); is('pair', c(9), c(9, 1), c(3)); is('twopair', c(9), c(9, 1), c(3), c(3, 1))
is('three', c(9), c(9, 1), c(9, 2)); is('straight', c(14), c(2, 1), c(3), c(4), c(5)); is('straight', c(10), c(11, 1), c(12), c(13), c(14))
is('flush', c(2), c(4), c(6), c(8), c(10)); is('full', c(9), c(9, 1), c(9, 2), c(3), c(3, 1)); is('four', c(9), c(9, 1), c(9, 2), c(9, 3))
is('sflush', c(5), c(6), c(7), c(8), c(9))
const T = R.newRun(); R.teachHand(T)
assert.deepStrictEqual(R.bestHand(T).ids.map(i => R.cardOf(T, i).r), [9, 9]); assert.strictEqual(T.pile.length + T.hand.length, 52)

// A simple player, to see how hard each level is with and without shipping.
let seed = 7
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
function play(level, skill, ship) {
  const G = R.newRun('standard', level, rnd)
  for (;;) {
    for (;;) {
      if (ship && !G.used.x) {
        G.used.x = 1; R.testsPass(G, rnd); R.take(G, R.offer(G, rnd)[0])
        if (!G.prUsed && G.round === 2) R.mergePR(G)
      }
      const best = R.bestHand(G)
      if (skill && G.discards && best.n < (G.target - G.score) / G.left) {
        const keep = R.evaluate(best.ids.map(i => R.cardOf(G, i))).scoring.map(x => x.id)
        G.sel = G.hand.filter(i => !keep.includes(i)).slice(-5)
        if (G.sel.length && R.refactor(G, rnd)) continue
      }
      if (skill && G.charges) { G.mash = Math.min(5, G.charges); G.charges = 0 }
      G.sel = best.ids
      const end = R.settle(G, R.scoreHand(G, best.ids.map(i => R.cardOf(G, i)), rnd), rnd)
      if (end === 'lose') return G.sprint * 3 + G.round
      if (end === 'win') break
    }
    if (G.sprint === 2 && G.round === 2) return 9
    R.take(G, R.offer(G, rnd)[0])
    R.nextRound(G, rnd)
  }
}
const only = process.argv[2]
for (const [level, l] of R.LEVELS.entries()) if (only === undefined || +only === level) for (const [who, skill] of [['only presses Hint', 0], ['good player', 1]]) for (const ship of [false, true]) {
  const n = 200, runs = Array.from({ length: n }, () => play(level, skill, ship)), pc = x => Math.round(100 * x / n) + '%'
  console.log(l.name.padEnd(7), who.padEnd(18), ship ? 'shipping  ' : 'cards only', 'beats round 1', pc(runs.filter(x => x > 0).length), ' wins', pc(runs.filter(x => x === 9).length), ' average rounds', (runs.reduce((a, b) => a + b) / n).toFixed(1))
}
