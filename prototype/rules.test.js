// node prototype/rules.test.js      every level, or add 0, 1 or 2 for one of them
const assert = require('assert')
const R = require('./rules.js')
const c = (r, s = 0) => ({ id: r * 10 + s, r, s, up: 0 })
const is = (id, ...cards) => assert.strictEqual(R.evaluate(cards).id, id)
is('high', c(2), c(9, 1)); is('pair', c(9), c(9, 1), c(3)); is('twopair', c(9), c(9, 1), c(3), c(3, 1))
is('three', c(9), c(9, 1), c(9, 2)); is('straight', c(14), c(2, 1), c(3), c(4), c(5)); is('straight', c(10), c(11, 1), c(12), c(13), c(14))
is('flush', c(2), c(4), c(6), c(8), c(10)); is('full', c(9), c(9, 1), c(9, 2), c(3), c(3, 1)); is('four', c(9), c(9, 1), c(9, 2), c(9, 3))
is('sflush', c(5), c(6), c(7), c(8), c(9)); is('high', { id: 1, bug: true, r: 0, s: 0, up: 0 })

// A simple player, to see how hard each level is with and without shipping.
let seed = 7
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
function subsets(a) { const out = []; for (let m = 1; m < 1 << a.length; m++) { const s = a.filter((_, i) => m >> i & 1); if (s.length <= 5) out.push(s) } return out }
function play(level, ship) {
  const G = R.newRun('starter', level, rnd)
  for (;;) {
    for (;;) {
      if (ship && !G.used.x) {
        G.used.x = 1; R.testsPass(G, rnd); R.fixBug(G); G.cash += 5
        const o = R.offer(G, 2, rnd, 1); if (!R.take(G, o[0])) R.take(G, o[o.length - 1])
        if (!G.prUsed && G.round === 2) R.mergePR(G)
      }
      const best = subsets(G.hand).filter(s => !G.link || G.link.every(i => s.includes(i)) || !G.link.some(i => s.includes(i)))
        .map(s => ({ s, n: R.scoreHand(G, s.map(i => R.cardOf(G, i)), () => 0.5).total })).sort((a, b) => b.n - a.n)[0]
      if (G.discards && best.n < (G.target - G.score) / G.plays_) {
        const keep = R.evaluate(best.s.map(i => R.cardOf(G, i))).scoring.map(x => x.id)
        G.sel = G.hand.filter(i => !keep.includes(i)).slice(-5)
        if (G.sel.length && R.refactor(G, rnd)) continue
      }
      if (ship && G.charges) { G.mash = Math.min(5, G.charges); G.charges = 0 }
      G.sel = best.s
      const end = R.settle(G, R.scoreHand(G, best.s.map(i => R.cardOf(G, i)), rnd), rnd)
      if (end === 'lose') return G.sprint * 3 + G.round
      if (end === 'win') break
    }
    if (G.sprint === 2 && G.round === 2) return 9
    R.payout(G)
    for (const o of R.offer(G, 3, rnd, 2)) if (G.cash >= o.cost && R.take(G, o)) G.cash -= o.cost
    R.nextRound(G, rnd)
  }
}
const only = process.argv[2]
for (const [level, l] of R.LEVELS.entries()) if (only === undefined || +only === level) for (const ship of [false, true]) {
  const n = 150, runs = Array.from({ length: n }, () => play(level, ship))
  console.log(l.name.padEnd(16), ship ? 'shipping' : 'cards only', 'wins', Math.round(100 * runs.filter(x => x === 9).length / n) + '%', 'average rounds cleared', (runs.reduce((a, b) => a + b) / n).toFixed(1))
}
