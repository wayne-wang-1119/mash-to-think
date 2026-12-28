// What a run can be made of: heroes, weapons, relics, enemies, rooms.
export type Weapon = 'tests' | 'grep' | 'refactor' | 'hotfix' | 'lint' | 'duck'
export type Relic = 'coffee' | 'keyboard' | 'phones' | 'monitor' | 'types' | 'cache' | 'logs' | 'cron' | 'backup' | 'plant' | 'debt' | 'chain' | 'fork' | 'eye' | 'gc'
export type Hero = 'fixer' | 'tester' | 'cleaner' | 'reviewer'
export type Foe = 'bug' | 'flaky' | 'leak' | 'conflict' | 'race' | 'alert' | 'legacy' | 'outage' | 'hydra'
export type Room = 'fight' | 'elite' | 'loot' | 'rest' | 'boss'

/** Name, and what it does in two short lines. */
export const WEAPONS: Record<Weapon, [string, string, string]> = {
  tests: ['Unit tests', 'Fires checks at', 'the nearest enemy'], grep: ['Grep', 'A beam through', 'everything in line'],
  refactor: ['Refactor', 'A pulse that hits', 'and pushes back'], hotfix: ['Hotfix', 'Lightning on', 'random enemies'],
  lint: ['Linter', 'Blades that', 'circle you'], duck: ['Rubber duck', 'Flies out', 'and comes back'],
}
export const RELICS: Record<Relic, [string, string, string]> = {
  coffee: ['Cold coffee', 'Attack 20%', 'faster'], keyboard: ['Loud keyboard', '+1 target for', 'tests and hotfix'],
  phones: ['Headphones', 'Dodge 1 in 5', 'hits'], monitor: ['Second monitor', '25% more', 'reach'],
  types: ['Strict types', 'Ignore the first', 'hit in each room'], cache: ['Warm cache', 'Double damage for', '5s in each room'],
  logs: ['Verbose logs', '+35% damage to', 'elites and bosses'], cron: ['Cron job', 'Hits everyone', 'every 8 seconds'],
  backup: ['Backup', 'Come back once', 'with half health'], plant: ['Desk plant', 'Heal 1 after', 'each room'],
  debt: ['Tech debt', '+45% damage,', '−2 max health'], chain: ['Chain reaction', 'Enemies explode', 'when they fall'],
  fork: ['Fork', '1 in 4 attacks', 'happens twice'], eye: ['Sharp eye', '1 in 6 hits does', 'triple damage'],
  gc: ['Garbage collector', 'Heal 1 every', '18 kills'],
}
/** Name, first weapon, relic it starts with, hood colours, and the lifetime work that unlocks it. */
export const HEROES: Record<Hero, { name: string; weapon: Weapon; relic: Relic; hood: [string, string]; need?: ['edits' | 'commits' | 'passes', number] }> = {
  fixer: { name: 'Fixer', weapon: 'hotfix', relic: 'coffee', hood: ['#5f8488', '#426065'] },
  tester: { name: 'Tester', weapon: 'tests', relic: 'eye', hood: ['#6f8a63', '#4d6547'], need: ['passes', 3] },
  cleaner: { name: 'Refactorer', weapon: 'refactor', relic: 'monitor', hood: ['#81759f', '#5b5276'], need: ['edits', 25] },
  reviewer: { name: 'Reviewer', weapon: 'grep', relic: 'types', hood: ['#a0785c', '#745540'], need: ['commits', 5] },
}
export const FOES: Record<Foe, { name: string; hp: number; speed: number; size: number; r: number }> = {
  bug: { name: 'a bug', hp: 9, speed: 3.1, size: 25, r: 9 }, flaky: { name: 'a flaky test', hp: 12, speed: 2.5, size: 27, r: 10 },
  leak: { name: 'a memory leak', hp: 30, speed: 1.5, size: 30, r: 12 }, conflict: { name: 'a merge conflict', hp: 20, speed: 2.2, size: 30, r: 11 },
  race: { name: 'a race condition', hp: 14, speed: 1.7, size: 26, r: 10 }, alert: { name: 'an alert', hp: 15, speed: 1.6, size: 26, r: 10 },
  legacy: { name: 'Legacy code', hp: 420, speed: 1, size: 74, r: 30 }, outage: { name: 'The outage', hp: 360, speed: 1.9, size: 68, r: 27 }, hydra: { name: 'Dependency hydra', hp: 380, speed: 1.3, size: 74, r: 29 },
}
/** Floor, floor speckle, wall, wall top, light. */
export const PLACES = [
  { name: 'Server room', c: ['#1a212a', '#222b36', '#2b3745', '#11161d', '#7fa3b8'] },
  { name: 'Archive', c: ['#241f1b', '#2e2822', '#40362c', '#171310', '#b89a72'] },
  { name: 'Night office', c: ['#1b2422', '#24302d', '#30423d', '#111816', '#88b09c'] },
  { name: 'Data core', c: ['#211d2a', '#2b2637', '#3a334b', '#15121c', '#9a8cc0'] },
] as const

const C: Record<string, string> = {
  k: '#0b0d11', w: '#c9c5b2', s: '#78828f', S: '#525b67', d: '#333b46', r: '#a35f5a', R: '#753f40', o: '#b98255', y: '#c0a565', Y: '#8c7544',
  g: '#739a6b', G: '#4f7050', b: '#6688ab', B: '#456180', m: '#8878ae', M: '#5f537f', f: '#c4a083', n: '#76583f', N: '#523c2c', c: '#aaa486', e: '#e2d9b4', t: '#5fa09a',
}
// Rows of 8 are mirrored to 16.
export const ART: Record<string, string[]> = {
  hero: ['......kk', '....kkhh', '...khhhh', '..khhhhh', '..khhkkk', '..khkfff', '..khkfkf', '..khkfff', '...kHkff', '..kkhHHH', '.khhhhhh', '.khhkhss', '.kfkkhse', '..k.khss', '....kdkk', '....kkk.'],
  bug: ['..k.....', '...k..kk', '....kkRR', '...kRRkk', '...kRewk', 'kk.kRkkR', '..kkkRRR', '...krrrk', 'kkkrrRrk', '..krrrrk', '..krRrrk', '.kkrrrrk', 'k..krrRk', '...kkrrk', '..k..kkk', '.k......'],
  flaky: ['..kkkkkk', '.kgggggg', 'kggggggg', 'kggkkkkk', 'kgkdddde', 'kgkdeddd', 'kgkddedd', 'kgkddddd', 'kggkkkkk', 'kggggggg', 'kgkkgggk', 'kggggkkk', '.kGGGGGG', '..kkkkkk', '...kGk..', '...kkk..'],
  leak: ['........', '......kk', '.....kbb', '....kbbb', '...kbbbb', '..kbbbbb', '..kbwkbb', '.kbbkkbb', '.kbbbbbb', '.kbbbkkk', 'kbbbbbbb', 'kbbbbbbb', 'kBbBbbbb', 'kBBBBBbB', '.kBBkkBB', '..kk..kk'],
  conflict: ['..kkk......kkk..', '.krrrk....kbbbk.', 'krrrrrk..kbbbbbk', 'krwkrrk..kbbkwbk', 'krkkrrrkkbbbkkbk', 'krrrrrrkkbbbbbbk', '.kwkwrrkkbbwkwk.', '..kkkrrkkbbkkk..', '....krrkkbbk....', '....krrrbbbk....', '....kkrmmbkk....', '...kmmmmmmmmk...', '..kmmmMMMMmmmk..', '..kmmmmmmmmmmk..', '..kmMkmmmmkMmk..', '...kk.kkkk.kk...'],
  race: ['........', '.....kkk', '....kyyy', '...kyyyy', '..kyykyy', '..kykkky', '..kyykky', '..kyyyyy', '...kYkkk', '....kYYY', '..kkkkkk', '.koookkk', 'kooooook', '.kookook', '..kk.kk.', '........'],
  alert: ['.......k', '......kr', '......kr', '.....krr', '.....krk', '....krre', '....krre', '...krrre', '...krrre', '..krrrre', '..krrrrk', '.krrrrre', '.krrrrrr', 'kRRRRRRR', 'kkkkkkkk', '...kk...'],
  legacy: ['.kkkkkkk', 'kccccccc', 'kcYYYYYY', 'kcYkkkkk', 'kcYkdrrd', 'kcYkdkrr', 'kcYkdrrd', 'kcYkdddd', 'kcYkdkkk', 'kcYkdkwk', 'kcYkkkkk', 'kccccccc', 'kcYkYkYc', '.kkkkkkk', '..kSkkSk', '.kSSk.kk'],
  outage: ['.......k', '...k..ko', '...kk.ko', '..koRkor', '..korroo', '.korrooy', '.korooyy', 'korroyyy', 'korykkyy', 'korykeky', 'korrykyy', 'korroyyy', '.korrykk', '.kRorrkw', '..kRRrrk', '...kkkkk'],
  hydra: ['..kkkk..', '.kggggk.', 'kgekgggk', 'kgkkggGk', 'kggggGk.', '.kwkggGk', '..k.kggG', '.....kgg', 'kkkk.kgg', 'ggggkkgg', 'gekggkgg', 'gkkggggg', 'kwkkgggg', '.kkGGggg', '..kGGGGG', '...kkkkk'],
  rack: ['kkkkkkkk', 'kSSSSSSS', 'kSkkkkkk', 'kSkgkddd', 'kSkkkkkk', 'kSkykddd', 'kSkkkkkk', 'kSkgkddd', 'kSkkkkkk', 'kSkkkddd', 'kSkkkkkk', 'kSkgkddd', 'kSkkkkkk', 'kSSSSSSS', 'kdddddkk', '.kkkkkkk'],
  desk: ['................', '...kkkkkkkk.....', '...kddddddk.kk..', '...kdttttdkkcck.', '...kdtttddkkcckk', '...kddddddk.kk..', '....kkkkkk......', 'kkkkkkSSkkkkkkkk', 'knnnnnnnnnnnnnnk', 'kNNNNNNNNNNNNNNk', 'kkkkkkkkkkkkkkkk', 'knNk........knNk', 'knNk........knNk', 'knNk........knNk', 'kkkk........kkkk', '................'],
  pot: ['.....k......k...', '....kgk.kkkkgk..', '...kggkkgggkgk..', '...kgGkgggGkk...', '.kkkgGgggGk.....', 'kggkkgGgGkkkk...', 'kgggkkgGkkgggk..', '.kGggkgGkggGk...', '..kkGgGGgGkk....', '....kkGGkk......', '...kkkkkkkk.....', '...knnnnnnk.....', '....knNNnk......', '....knNNnk......', '.....kkkk.......', '................'],
}
// Eight by eight.
export const ICON: Record<Weapon | Relic | Room | 'heart' | 'empty' | 'save', string[]> = {
  tests: ['........', '.......g', '......gg', 'g....gg.', 'gg..gg..', '.gggg...', '..gg....', '........'], grep: ['.sss....', 's...s...', 's...s...', 's...s...', '.sssn...', '....nn..', '.....nn.', '......nn'],
  refactor: ['.mmmmmm.', 'm......m', 'm.mmmm.m', 'm.m..m.m', 'm.m..m.m', 'm.mmmm.m', 'm......m', '.mmmmmm.'], hotfix: ['....yyy.', '...yyy..', '..yyy...', '.yyyyyy.', '....yy..', '...yy...', '..yy....', '..y.....'],
  lint: ['...s....', '.s.s.s..', '..www...', 'sswSwss.', '..www...', '.s.s.s..', '...s....', '........'], duck: ['..yyy...', '.yykyy..', 'ooyyyy..', '..yyy..y', '.yyyyyyy', '.yyyyyyy', '..yyyyy.', '........'],
  coffee: ['..s.s...', '...s.s..', 'wwwwww..', 'wnnnnwww', 'wwwwww.w', 'wwwwwwww', '.wwww...', 'ssssss..'], keyboard: ['........', 'ssssssss', 'swswswss', 'sssssss.', 'swswswss', 'sswwwwss', 'ssssssss', '........'],
  phones: ['..dddd..', '.d....d.', 'd......d', 'rr....rr', 'rr....rr', 'rr....rr', '.r....r.', '........'], monitor: ['ssssssss', 'sttttttd', 'sttttttd', 'sttttttd', 'dddddddd', '...ss...', '..ssss..', '........'],
  types: ['bbbbbbbb', 'bwwwbwwb', 'bbwbbwbb', 'bbwbbwwb', 'bbwbbbwb', 'bbwbbwwb', '.bbbbbb.', '..bbbb..'], cache: ['...o....', '..oo....', '..ooo.o.', '.ooyooo.', 'ooyyyoo.', 'oyyeyyo.', '.oyeyo..', '..ooo...'],
  logs: ['wwwwww..', 'wSSSww..', 'wwwwww..', 'wSSSSw..', 'wwwwww..', 'wSSwww..', 'wwwwwww.', '.wwwwww.'], cron: ['..ssss..', '.swwwws.', 'swwkwwws', 'swwkwwws', 'swwkkkws', 'swwwwwws', '.swwwws.', '..ssss..'],
  backup: ['bbbbbbb.', 'bswwsbbb', 'bswwsbbb', 'bbbbbbbb', 'bwwwwwwb', 'bwSSSSwb', 'bwwwwwwb', 'bbbbbbbb'], plant: ['...gg...', '.g.gg.g.', '.gggggg.', '..gggg..', '...gg...', '.nnnnnn.', '..nnnn..', '..nnnn..'],
  debt: ['.yyyyyy.', 'yyYYYYyy', 'yY.rr.Yy', 'yY.rr.Yy', 'yY....Yy', 'yY.rr.Yy', 'yyYYYYyy', '.yyyyyy.'], chain: ['o..o..o.', '.o.y.o..', '..yyy...', 'ooyeyooo', '..yyy...', '.o.y.o..', 'o..o..o.', '........'],
  fork: ['.g....g.', 'ggg..ggg', '.g....g.', '.g....g.', '.gg..gg.', '..gggg..', '...gg...', '..gggg..'], eye: ['........', '..wwww..', '.wwbbww.', 'wwbkkbww', 'wwbkkbww', '.wwbbww.', '..wwww..', '........'],
  gc: ['..ssss..', 'ssssssss', '.SSSSSS.', '.SsSsSs.', '.SsSsSs.', '.SsSsSs.', '.SSSSSS.', '..SSSS..'],
  fight: ['r......r', '.r.rr.r.', '..rrrr..', 'rrwrrwrr', '..rrrr..', 'rrrrrrrr', '..rrrr..', '.r....r.'], elite: ['.oooooo.', 'oooooooo', 'okkookko', 'okkookko', 'oooooooo', '.ookkoo.', '.oooooo.', '.o.oo.o.'],
  loot: ['.nnnnnn.', 'nnnnnnnn', 'nnnyynnn', 'kkkyykkk', 'nnnyynnn', 'nnnnnnnn', 'nnnnnnnn', 'NNNNNNNN'], rest: ['...o....', '..oo....', '..oyo...', '.oyyo...', '.oyyyo..', '..oyo...', 'nn.nn.nn', '.nnnnnn.'],
  boss: ['y..yy..y', 'yy.yy.yy', 'yyyyyyyy', 'yryyyyry', 'yyyyyyyy', '........', 'yyyyyyyy', '........'],
  heart: ['.rr..rr.', 'rrrrrrrr', 'rrrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..', '...rr...', '........'], empty: ['.dd..dd.', 'd..dd..d', 'd......d', 'd......d', '.d....d.', '..d..d..', '...dd...', '........'],
  save: ['tttttt..', 'twwwttt.', 'twwwttt.', 'tttttttt', 'ttwwwwtt', 'ttwwwwtt', 'ttwwwwtt', 'tttttttt'],
}

const mix = (hex: string, to: number, by: number) =>
  '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - by) + to * by).toString(16).padStart(2, '0')).join('')

/** A sprite as paths. Light falls from the top left, so edges are lit and shaded on the way. */
export function pixels(rows: string[], id: string, swap: Record<string, string> = {}): string {
  const full = rows.map(r => (r.length === 8 && rows.length === 16 ? r + [...r].reverse().join('') : r)), w = full[0]!.length, by: Record<string, string> = {}
  const solid = (x: number, y: number) => { const c = full[y]?.[x]; return c !== undefined && c !== '.' && c !== 'k' }
  const tone = (x: number, y: number) => {
    const ch = full[y]?.[x]
    if (ch === undefined || ch === '.') return ''
    const c = swap[ch] ?? C[ch] ?? '#ff00ff'
    if (ch === 'k' || ch === 'e') return c
    if (!solid(x, y - 1) || !solid(x - 1, y)) return mix(c, 255, 0.17)
    return !solid(x, y + 1) || !solid(x + 1, y) ? mix(c, 0, 0.27) : c
  }
  full.forEach((_, y) => { for (let x = 0; x < w;) { const c = tone(x, y); let n = 1; while (x + n < w && tone(x + n, y) === c) n++; if (c) by[c] = `${by[c] ?? ''}M${x} ${y}h${n}v1h-${n}z`; x += n } })
  return `<symbol id="${id}" viewBox="0 0 ${w} ${full.length}">${Object.entries(by).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</symbol>`
}
