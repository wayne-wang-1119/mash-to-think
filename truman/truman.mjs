#!/usr/bin/env node
// node truman.mjs [session.jsonl] [--out episode.html]   make an episode
// node truman.mjs --live [session.jsonl] [--port 4747]    watch the session you are in
import { createServer } from 'node:http'
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { read, reader } from './src/log.mjs'
import { episode, facts, span } from './src/story.mjs'

const args = process.argv.slice(2), live = args.includes('--live'), opt = k => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1] }
const named = args.find((a, i) => !a.startsWith('--') && !['--out', '--port'].includes(args[i - 1]))
const newest = dir => existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.jsonl')).map(f => join(dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] : undefined
function find() {
  const root = join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'projects')
  return newest(join(root, process.cwd().replace(/[^a-zA-Z0-9]/g, '-')))
}
const file = named ? resolve(named) : find()
if (!file || !existsSync(file)) { console.error(named ? `No such file: ${named}` : 'No Claude Code session found for this folder. Run this in a project you have used Claude Code in, or name a session .jsonl file.'); process.exit(1) }
const template = readFileSync(new URL('page.html', import.meta.url), 'utf8')
const page = data => template.replace('__DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c'))

if (!live) {
  const events = read(readFileSync(file, 'utf8'))
  if (!events.length) { console.error('Nothing has happened in that session yet.'); process.exit(1) }
  const out = resolve(opt('--out') ?? 'episode.html'), f = facts(events)
  writeFileSync(out, page({ events }))
  console.log(`${out}\n${f.tools} tool calls, ${f.fails} failures and ${f.forgets} memory wipes over ${span(f.length)}, cut to ${Math.round(episode(events).reduce((a, s) => a + s.d, 0))} seconds.`)
} else {
  const port = Number(opt('--port') ?? 4747), next = reader(), events = [], clients = new Set(), utf8 = new StringDecoder('utf8')
  let pos = 0, rest = ''
  const pull = () => {
    const size = statSync(file).size
    if (size <= pos) return
    const fd = openSync(file, 'r'), buf = Buffer.alloc(size - pos)
    const got = readSync(fd, buf, 0, buf.length, pos)
    closeSync(fd); pos += got
    const lines = (rest + utf8.write(buf.subarray(0, got))).split('\n')
    rest = lines.pop()
    for (const e of lines.flatMap(next)) { events.push(e); for (const c of clients) c.write(`data: ${JSON.stringify(e)}\n\n`) }
  }
  pull(); setInterval(pull, 400)
  createServer((q, r) => {
    // Only this computer, and only by its own name, so another website cannot read it.
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(q.headers.host)) { r.writeHead(403); return r.end() }
    if (q.url === '/events') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); r.write(':\n\n'); clients.add(r); return q.on('close', () => clients.delete(r)) }
    if (q.url !== '/') { r.writeHead(404); return r.end() }
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(page({ live: true, events }))
  }).listen(port, '127.0.0.1', () => console.log(`He is on air: http://localhost:${port}`))
}
