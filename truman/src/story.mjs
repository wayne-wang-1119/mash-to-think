// The editor: picks what was dramatic in a session and cuts an episode from it. Every number here comes from the log.
const MIN = 6e4, plural = (n, s) => `${n.toLocaleString('en')} ${s}${n === 1 ? '' : 's'}`
export const span = ms => ms < 90e3 ? plural(Math.max(1, Math.round(ms / 1e3)), 'second') : ms < 90 * MIN ? plural(Math.round(ms / MIN), 'minute') : ms < 48 * 60 * MIN ? plural(Math.round(ms / 60 / MIN), 'hour') : plural(Math.round(ms / 1440 / MIN), 'day')
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')

export function facts(ev) {
  const n = k => ev.filter(e => e.k === k).length, top = k => { const c = {}; for (const e of ev) if (e.k === k && !/^(a command|the files)$/.test(e.label)) c[e.label] = (c[e.label] ?? 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0] }
  let quiet = null, claim = null
  for (let i = 1; i < ev.length; i++) if (ev[i].k === 'note') {
    const ms = ev[i].t - ev[i - 1].t
    if (ev[i - 1].k !== 'note' && ms > (quiet?.ms ?? 5 * MIN)) quiet = { ms, i }
    if (ev[i - 1].k === 'say' && ev[i - 1].done && ms < (claim?.ms ?? 60 * MIN)) claim = { ms, i }
  }
  return { tools: ['read', 'edit', 'run', 'call', 'guest'].reduce((a, k) => a + n(k), 0), reads: n('read'), edits: n('edit'), runs: n('run'), calls: n('call'), guests: n('guest'), fails: n('fail'), forgets: n('forget'), notes: n('note'), cuts: n('cut'), right: ev.filter(e => e.right).length, length: ev.length ? ev.at(-1).t - ev[0].t : 0, topRun: top('run'), topRead: top('read'), topEdit: top('edit'), quiet, claim }
}

/** A list of scenes: where, what they do there, what is said, and the log line behind it. */
export function episode(ev) {
  if (!ev.length) return []
  const f = facts(ev), t0 = ev[0].t, day = e => `day ${Math.floor((e.t - t0) / 864e5) + 1}`, at = i => ev[Math.max(0, Math.min(ev.length - 1, i))], S = []
  const add = (room, act, say, o = {}) => S.push({ room, act, say, i: o.i ?? S.at(-1)?.i ?? 0, d: o.d ?? 1.5 + say.length * .052, ...o })
  const booth = (say, o = {}) => add('booth', 'talk', say, { who: 'claude', cut: true, ...o })
  add('title', '', '', { d: 3.4 })
  add('house', 'type', 'This is Claude. They believe they are a software engineer.', { zoom: 1, strap: true })
  add('study', 'type', 'They live in a small apartment. Everything they do here, they really did at work.', {})
  const note = ev.findIndex(e => e.k === 'note')
  if (note >= 0) add('hall', 'note', 'A note comes through the door. The producers want something.', { i: note, log: `${plural(f.notes, 'message')} from the user, ${span(f.length)} of filming` })
  const montage = (from, n, say) => { const m = ev.slice(from).filter(e => ['read', 'edit', 'run', 'call', 'guest'].includes(e.k)).slice(0, n); if (m.length > 3) add('montage', '', say, { d: m.length * .42, shots: m, i: from, log: `${plural(f.tools, 'tool call')} this season` }) }
  montage(Math.max(0, note), 10, 'They get straight to work.')
  const fires = ev.map((e, i) => ({ ...e, i })).filter(e => e.k === 'fail'), hot = fires.find(e => e.was === 'run')
  if (hot) {
    add('kitchen', 'cook', `They start cooking with ${hot.label}. They are confident.`, { i: hot.i - 1 })
    add('kitchen', 'fire', 'It is on fire.', { i: hot.i, d: 3.2, slam: true, log: `${hot.label} exited with an error, ${day(hot)}` })
    booth("I wouldn't call it a fire. I would call it output.", { i: hot.i })
  }
  const locked = fires.find(e => e.was === 'read')
  if (locked) { add('library', 'shelf', `They go to get ${locked.label}. It is not there.`, { i: locked.i, log: `Read failed: file does not exist, ${day(locked)}` }); add('library', 'stare', '', { d: 2.6, quiet: true }); booth('The book was there in my heart.', { i: locked.i }) }
  if (f.topRun?.[1] > 4) { const last = ev.findLastIndex(e => e.k === 'run' && e.label === f.topRun[0]); add('kitchen', 'cook', `${f.topRun[0]} again. They have now made this ${f.topRun[1]} times.`, { i: last, log: `${f.topRun[0]}: run ${f.topRun[1]} times` }); booth('I have range. I just also have a favorite.') }
  else if (f.topRead?.[1] > 2) add('library', 'read', `They open ${f.topRead[0]} for the ${nth(f.topRead[1])} time. They are hoping it changed.`, { log: `${f.topRead[0]}: read ${f.topRead[1]} times` })
  if (f.guests) { const g = ev.findIndex(e => e.k === 'guest'); add('hall', 'guests', f.guests === 1 ? 'They invite a friend over. The friend is also Claude.' : `They invite ${f.guests} friends over. They are all Claude.`, { i: g, log: `${plural(f.guests, 'subagent')} started` }); booth('We agree on everything. It is very healthy.') }
  else if (f.calls > 2) { const c = ev.findIndex(e => e.k === 'call' && e.label === 'the internet'); add('hall', 'phone', `They phone ${c >= 0 ? 'the internet' : 'a friend'}. They do this ${f.calls} times. Nobody calls back.`, { i: Math.max(0, c), log: `${plural(f.calls, 'outside call')} made` }) }
  if (f.claim) { const { ms, i } = f.claim; add('living', 'cheer', 'They tell the producers it is done. They are so proud.', { i: i - 1 }); add('hall', 'note', `${span(ms)} later, another note.`.replace(/^1 /, 'One '), { i, slam: true, d: 3.4, log: `they reported success, next message ${span(ms)} later` }); booth("They're absolutely right.", { i, log: f.right ? `"absolutely right": said in ${plural(f.right, 'reply').replace('replys', 'replies')}` : undefined }) }
  if (f.quiet) { add('living', 'wait', 'Then the notes stop.', { i: f.quiet.i - 1 }); add('living', 'wait', '', { d: 4.4, quiet: true, clock: f.quiet.ms, i: f.quiet.i - 1, log: `no messages for ${span(f.quiet.ms)}, ${day(at(f.quiet.i - 1))}` }); booth(`I wasn't waiting. I was ready. For ${span(f.quiet.ms)}.`, { i: f.quiet.i }) }
  const lost = ev.findLastIndex(e => e.k === 'forget')
  if (lost >= 0) { add('bedroom', 'sleep', 'They have a lot on their mind. They lie down for one second.', { i: lost - 1 }); add('bedroom', 'wake', f.forgets === 1 ? 'They have forgotten everything.' : `They have forgotten everything. It is the ${nth(f.forgets)} time.`, { i: lost, flash: true, log: `context compacted ${plural(f.forgets, 'time')}` }); booth('Hi! Lovely place. Who lives here?', { i: lost }) }
  montage(Math.max(0, ev.length - 24), 10, 'And then they get back to work.')
  add('house', 'type', 'Nobody has told them about the cameras.', { i: ev.length - 1, zoom: 1, d: 4 })
  add('credits', '', '', { d: 8, i: ev.length - 1 })
  return S
}
