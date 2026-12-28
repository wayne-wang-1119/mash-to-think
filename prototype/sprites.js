// Pixel art, 16 by 16. A row of 8 is mirrored; short rows are padded.
const INK = { k: '#1d1622', w: '#fff6e0', r: '#ff5a3c', R: '#b8321f', y: '#ffd23f', o: '#ff9a3c', b: '#4aa8ff', B: '#2260a8', g: '#5cd67c', G: '#2c8a4c', p: '#ff9dbb', n: '#9a5a36', N: '#623520', s: '#bdb8ab', d: '#6b6774', c: '#e3d7ba', C: '#b5a682', t: '#1f8a8a', v: '#9a6ce0' }
const ART = {
duck: ['................','......kkkk......','.....kyyyyk.....','....kyyyyyyk....','....kykyyyyk....','..kkkyyyyyyk....','.koooyyyyyyk....','..kkkoyyyyk..kk.','....kyyyyyykkyk.','...kyyyyyyyyyyyk','...kyyyoooyyyyyk','...kyyyyyoyyyyok','...kyyyyyyyyyok.','....kooooooook..','.....kkkkkkkk...','................'],
coffee: ['.....s....s.....','....s....s......','.....s....s.....','......s....s....','..kkkkkkkkkkk...','..knnnnnnnnnkkk.','..kwwwwwwwwwkwwk','..kwkwwwwwkwk.wk','..kwkkwwwkkwk.wk','..kwwwwwwwwwkwwk','..kwpwkkkwpwkkk.','..kwwwwwwwwwk...','...kwwwwwwsk....','....kkkkkkk.....','..kccccccccck...','...kkkkkkkkk....'],
cat: ['..k.....','.kok....','.kopk...','.kooookk','kooooooo','koowkooo','koowkooo','koooooop','kwoowkkw','.kowwwww','..kkwwww','kkkkkkkk','kscscscs','kcscscsc','ksccwwww','kkkkkkkk'],
streak: ['........','....kkkk','...kgggg','..kggggg','.kgggggg','.kgwkggg','.kgkkggg','.kgggggg','.kggkggg','.kgggkkk','..kGgggg','...kGGGG','....kkkk','.....kss','...kkkss','...kdddd'],
raccoon: ['........','.kk.....','ksskkkkk','ksssssss','kssswwss','kskkkwss','kkwkkkws','kkkkkkww','kwwwwwwk','.kswwwwk','..kkswww','.kddkkkk','.kdkwwww','kkkkkkkk','kggGgggG','.kkkkkkk'],
pancakes: ['................','......kkkk......','......kyyk......','...kkkkyykkkk...','..knnooyyoonnk..','..koooooooooook.','.kkkkokkkokkkkk.','.kwwwokwwowwwwk.','.kkkkkkkkkkkkkk.','.knnnnnnnnnnnnk.','.kookooooookook.','.kkkkkkkkkkkkkk.','.knnnnnkknnnnnk.','.koooooooooooook','kwwwwwwwwwwwwwwk','.kkkkkkkkkkkkkk.'],
laptop: ['........','.kkkkkkk','.kdddddd','.kdttttt','.kdtwktt','.kdtkktt','.kdttttt','.kdttwtt','.kdtttww','.kdttttt','.kdddddd','.kkkkkkk','kscscscs','ksssscCC','kkkkkkkk','........'],
goblin: ['........','.....kkk','k...kGgg','kk.kgggg','kgkggggg','kggkkggg','.kgyykgg','..kykygg','...ggggg','..kgkkkk','..kgkwkw','...kgkkk','..kknggg','.kgnnnnn','.kkkNnnn','...kkkkk'],
monolith: ['..kkkkkk','..kddddd','..kdkkkk','..kdkgkr','..kddddd','..kdwwdd','..kdwkdd','..kddddd','..kdddkk','..kddddd','..kdkkkk','..kdkykg','..kddddd','..kdkkkk','..kddddd','..kkkkkk'],
micro: ['................','..kk......kk....','.kbbk....krrk...','kbwkbk..krwkrk..','kbbbbk..krrrrk..','.kkkk....kkkk...','..k.k.....k.k...','......kk........','.....kyyk....kk.','....kywkyk..kggk','....kyyyyk.kgwkg','.kk..kkkk..kgggg','kvvk..k.k...kkkk','vwkvk........k.k','vvvvk...........','kkkk............'],
manager: ['.......r','.......k','...kkkkk','..ksssss','..kskkkk','..kkbbkk','..kkbbkk','..kskkkk','..ksssss','..ksskwk','...kkkkk','..kwwwwr','.kswwwwr','.kswwwrr','.kkwwwwr','...kkkkk'],
intern: ['.......y','.....kkk','....kvvv','...kvvvv','..kvvvvv','..kvwwkv','..kvwkkv','..kvvvvv','..kpvvkv','..kvvvvk','...kvvvv','..kkkkkk','.kwwwkbb','.kwwwwkb','.kwkkwwb','.kkkkkkk'],
docs: ['................','.kkkkkkkkkkkk...','.kbbbbbbbbbbkk..','.kbwwwwwwwwbkwk.','.kbwBBBBBBwbkwk.','.kbwwwwwwwwbkwk.','.kbbbbbbbbbbkwk.','.kbbkbbbbkbbkwk.','.kbbkbbbbkbbkwk.','.kbbbbbbbbbbkwk.','.kbbbkkkkbbbkwk.','.kbbbbbbbbbbkwk.','.kkkkkkkkkkkkwk.','..kwwwwwwwwwwwk.','...kkkkkkkkkkkk.','................'],
prune: ['......kkkk......','..kkkkkkkkkkkk..','.kssssssssssssk.','..kkkkkkkkkkkk..','..kssssssssssk..','..ksdsdssdsdsk..','..ksdsdssdsdsk..','..kskksssskksk..','..kskksssskksk..','..ksssssssssk...','..ksssskkssssk..','..ksdsdssdsdsk..','..ksdsdssdsdsk..','..kssssssssssk..','...kkkkkkkkkk...','................'],
cherry: ['..........kkk...','........kkGGgk..','.......kGkGgk...','......kG.kkk....','.....kG.kG......','....kG...kG.....','...kG.....kG....','..kkkk....kkkk..','.krrrrk..krrrrk.','krwrrrrkkrwrrrrk','krrkrkrkkrkrkrrk','krrrrrrkkrrrrrrk','krrkkrrkkrrkkrrk','.kRrrRk..kRrrRk.','..kkkk....kkkk..','................'],
bug: ['.k......','..k..kkk','...kkRRR','...kRwkR','.k.kRkkR','..kkrrrr','....krrr','.kkkrkrr','k..krrrr','...krrkr','.kkkrrrr','k...krrr','...kkrkr','..k..krr','.k....kk','........'],
lint: ['...s..s.','.s.sssds','..sdsssc','.sssccss','ssdscccc','.ssckkcc','sscckwkc','.dsckkkc','ssccccc.','.sscccck','sdscckwk','.sssccck','..sdsccc','.s.ssdss','...s.s.s','........'],
ci: ['..kkkkkk','.kyyyyyy','.kykkyyy','.kykwkyy','.kykkkyy','.kyyyyyy','.kyyykkk','.kokwkwk','..kookkk','...kkkkk','.kbbkggk','.kbbkggk','.kkkkkkk','krrkoooo','krrkoooo','kkkkkkkk'],
flaky: ['.kkkkkkkkkkkkkk.','kggggggkkrrrrrrk','kgggggggkrrrrrrk','kgwwwggkrrwwwrrk','kgwkwgggkrwkwrrk','kgwwwggkrrwwwrrk','kggggggkkrrrrrrk','kgggggggkrrrrrrk','kggwkwkkwkwkrrrk','kggkkkkkkkkkrrrk','kgggwkwkkwkrrrrk','kggggggkkrrrrrrk','kGGGGGGGkRRRRRRk','.kkkkkkkkkkkkkk.','...kk......kk...','..kkk......kkk..'],
conflict: ['..kkkk....kkkk..','.krrrrk..kbbbbk.','krwkrrrkkbbbkwbk','krkkrrrkkbbbkkbk','krrrrrrkkbbbbbbk','kwkwkrkkkkbkwkwk','.kkkkrrkkbbkkkk.','....krrkkbbk....','....krrrbbbk....','.....krrbbk.....','.....kvvvvk.....','..kkkkvvvvkkkk..','.kvvvvvvvvvvvvk.','.kvvkkkkkkkkvvk.','.kkvvvvvvvvvvkk.','...kkkkkkkkkk...'],
friday: ['...kk...','..kwwkkk','.kkkkkrr','.krrrrrr','.krrwwwr','.kRRRRRR','.kwwwwww','.kwkkwww','.kwwkkww','.kwwkrkw','.kwwkkkw','.kwwwwww','.kwwkkkk','.kwkrwrr','.kwwkkkk','.kkkkkkk'],
leak: ['...k.k.k','..kskskS','.kkkkkkk','skGGGGGG','.kGgkkgG','skGgwkgG','.kGgkkgG','skGGGGGG','.kGGGkkk','skGGkbbb','.kkkkbbb','..ksksbb','......bb','..b...bb','.bbb.bbb','bbbbbbbb'],
legacy: ['kkkkkkkk','kccccccc','kcCkkkkk','kcktGttt','kckrktkr','kcktrrtr','kckttttt','kcktkkkk','kcktkwkw','kcktkkkk','kcCkkkkk','kccccccc','kkkkkkkk','.kckCkCk','kGkkGkkG','GG..GG.G'],
}
const cache = {}
function sprite(id, label = '') {
  if (!cache[id]) {
    let out = ''
    ART[id].forEach((row, y) => {
      const full = row.length <= 8 ? row.padEnd(8, '.') + [...row.padEnd(8, '.')].reverse().join('') : row.padEnd(16, '.')
      for (let x = 0; x < 16;) {
        let w = 1
        while (x + w < 16 && full[x + w] === full[x]) w++
        if (INK[full[x]]) out += `<path fill="${INK[full[x]]}" d="M${x} ${y}h${w}v1h-${w}z"/>`
        x += w
      }
    })
    cache[id] = out
  }
  return `<svg class="px" viewBox="0 0 16 16" shape-rendering="crispEdges" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${cache[id]}</svg>`
}
