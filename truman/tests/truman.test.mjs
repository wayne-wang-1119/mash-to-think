import { test } from 'node:test'
import assert from 'node:assert/strict'
import { program, read } from '../src/log.mjs'
import { episode, facts } from '../src/story.mjs'
let clock = Date.parse('2026-01-01T09:00:00Z')
const line = o => JSON.stringify({ timestamp: new Date(clock += 60e3).toISOString(), ...o })
const use = (id, name, input) => line({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } })
const result = (id, is_error) => line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error, content: 'SECRET output' }] } })
const you = content => line({ type: 'user', message: { content } })
const LOG = [you('SECRET plan'), use('a', 'Read', { file_path: '/home/SECRET/app.ts' }), result('a'), use('b', 'Bash', { command: 'cd /x && TOKEN=SECRET npm test --key SECRET' }), result('b', true), 'not json', line({ type: 'system', subtype: 'compact_boundary' }), line({ type: 'user', isCompactSummary: true, message: { content: 'SECRET summary' } }), line({ type: 'assistant', message: { content: [{ type: 'text', text: 'All fixed, SECRET.' }] } }), you('no')].join('\n')
test('reads what happened', () => assert.deepEqual(read(LOG).map(e => [e.k, e.label]), [['note', undefined], ['read', 'app.ts'], ['run', 'npm test'], ['fail', 'npm test'], ['forget', undefined], ['say', undefined], ['note', undefined]]))
test('keeps no messages, arguments, folders or output', () => { const ev = read(LOG); assert.ok(!JSON.stringify([ev, episode(ev)]).includes('SECRET')) })
test('names the program, not its arguments', () => { assert.equal(program('A=1 node x.js --token abc'), 'node'); assert.equal(program('git push origin'), 'git push'); assert.equal(program('"$X" y'), 'a command') })
test('counts are right and every scene has a real event behind it', () => { const ev = read(LOG), f = facts(ev); assert.deepEqual([f.tools, f.fails, f.forgets, f.notes], [2, 1, 1, 2]); for (const s of episode(ev)) assert.ok(s.i >= 0 && s.i < ev.length && s.d > 0) })
test('an empty or tiny session still makes sense', () => { assert.deepEqual(episode([]), []); assert.ok(episode(read(you('hi'))).length > 3) })
