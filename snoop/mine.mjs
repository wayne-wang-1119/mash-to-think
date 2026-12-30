#!/usr/bin/env node
// Makes a version of the game where Claude finds real things in one of your own git repositories.
//   node mine.mjs [path to a repository]
// Reads git only, sends nothing anywhere, and writes mine.html next to this file. That page holds real
// file names and commit messages, so look at it before you share it.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = process.argv[2] || '.', here = dirname(fileURLToPath(import.meta.url))
const git = (...a) => { try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean) } catch { return [] } }
if (!git('rev-parse', '--git-dir').length) { console.error(`${repo} is not a git repository`); process.exit(1) }
const cut = (s, n) => s.length > n ? s.slice(0, n - 3) + '...' : s, many = (n, w) => `${n} ${w}${n === 1 ? '' : 'S'}`
const out = [], add = (title, note, seconds = 1.2) => out.push([cut(title, 40), cut(note, 34), seconds, '', 1])

const log = git('log', '--no-merges', '-n', '5000', '--format=%aI%x09%s').map(l => l.split('\t'))
const fixes = log.filter(([, s]) => /^\W*(fix|wip|oops|typo|update|temp)\b/i.test(s))
if (fixes.length > 1) add(`${fixes.length} COMMITS SAYING "${fixes[0][1].match(/\w+/)[0].toLowerCase()}"`.replace(/"\w+"/, '"fix" OR "wip"'), `Last one: "${cut(fixes[0][1], 20)}"`)
const night = log.find(([t]) => Number(t.slice(11, 13)) < 5)
if (night) add(`COMMIT AT ${Number(night[0].slice(11, 13)) || 12}:${night[0].slice(14, 16)} AM`, `"${cut(night[1], 30)}"`)
const dirty = git('status', '--porcelain').length
if (dirty) add(`${many(dirty, 'FILE')} NOT COMMITTED`, 'One spilled coffee away.')
const stash = git('stash', 'list').length
if (stash) add(many(stash, 'STASH').replace('STASHS', 'STASHES'), 'Nobody is coming back for these.')
const all = git('branch', '--format=%(refname:short)').length, merged = git('branch', '--merged', '--format=%(refname:short)').length
if (all > 3) add(`${all} BRANCHES`, `Not merged: ${all - merged}.`)
const edits = {}
for (const f of git('log', '--no-merges', '-n', '2000', '--name-only', '--format=')) if (!/lock|\.(png|jpg|mp4|svg)$/.test(f)) edits[f] = (edits[f] || 0) + 1
const top = Object.entries(edits).sort((a, b) => b[1] - a[1])[0]
if (top?.[1] > 3) add(top[0].split('/').at(-1), `Changed ${top[1]} times.`)
const todos = git('grep', '-nIE', '\\b(TODO|FIXME|HACK)\\b', '--', ':!*.min.*', ':!*lock*', ':!*.html')
if (todos.length) {
  const when = todos.slice(0, 15).map(l => l.split(':')).map(([f, n]) => Number(git('blame', '-L', `${n},${n}`, '--porcelain', '--', f).find(x => x.startsWith('author-time'))?.split(' ')[1])).filter(Boolean)
  add(`${todos.length} TODO${todos.length === 1 ? '' : 'S'}`, when.length ? `One is from ${new Date(Math.min(...when) * 1000).getFullYear()}.` : 'Not today, though.')
}
const files = git('ls-files'), old = files.find(f => /(final|old|copy|backup|_v\d|temp)\b[^/]*\.\w+$/i.test(f))
if (old) add(old.split('/').at(-1), 'Sure it is.')
if (files.length && !files.some(f => /(^|[/._-])(tests?|spec)s?[/._-]/i.test(f))) add('TESTS', 'Found: 0.')

const page = readFileSync(join(here, 'index.html'), 'utf8').replace('/*FOUND*/', () => `var FOUND=${JSON.stringify(out).replace(/</g, '\\u003c')}`)
writeFileSync(join(here, 'mine.html'), page)
for (const [t, n] of out) console.log(`${t}: ${n}`)
console.log(`\n${out.length} real finds. Open ${join(here, 'mine.html')}`)
