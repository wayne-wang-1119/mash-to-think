import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Form, Shift, Stamp } from '../types'
import { after, fake, formOf, linesOf, lookOf, NEW_SHIFT, QUICK, report } from './form'
import { picture } from './scene'

const desks = atom({ plugin: 'please-allow', key: 'desks' } as const, {} as Record<string, Form>)
const shift = atom({ plugin: 'please-allow', key: 'shift' } as const, NEW_SHIFT as Shift)
const isOn = atom({ plugin: 'please-allow', key: 'isOn' } as const, true)

/** Tools at once that can each have a desk. More than that go to the normal prompt. */
const DESKS = ['booth', 'booth-2', 'booth-3']
/** The modes where Claude Code would ask you, and not a classifier or nobody. */
const ASKS_YOU = ['default', 'acceptEdits']
/** Questions only you can answer keep their own dialogs. */
const NOT_HERE = ['AskUserQuestion', 'ExitPlanMode', 'EnterPlanMode']
/** Nobody at the desk for this long, and the normal prompt takes over, with its notification. */
const PATIENCE_MS = 60_000
/** A click this soon was meant for something else. */
const TOO_SOON_MS = 600
const STAMP_MS = 850
const FINE_MS = 2600

const clear = ($: EngineInterface, id: string) => update($, desks, old => Object.fromEntries(Object.entries(old).filter(([k]) => k !== id)))

/** Shows one form and waits. Null means nobody stamped it. */
const ask = async ($: EngineInterface, id: string, form: Form): Promise<Stamp | null> => {
  await update($, desks, old => ({ ...old, [id]: form }))
  try {
    const bored = $.clock.after(PATIENCE_MS, () => void (async () => {
      const now = (await read($, desks))[id]
      if (now?.ticket === form.ticket && !now.stamp) await $.ui.close({ id })
    })())
    const closed = await $.ui.open({ id, title: 'Please Allow', wait: true, focus: true, columns: 62, rows: 34, backgroundColor: '#1b1d15' })
    void bored
    if (!closed.isPlaced || closed.origin?.kind !== 'plugin') return null
    const value = closed.value as { ticket?: unknown; stamp?: unknown } | undefined
    // The stamp must be for this very form.
    return value?.ticket === form.ticket && (value.stamp === 'allow' || value.stamp === 'deny') ? value.stamp : null
  } finally {
    await clear($, id)
  }
}

const press = async ($: EngineInterface, id: string, ticket: string, stamp: Stamp) => {
  const now = await $.clock.now(), form = (await read($, desks))[id]
  if (!form || form.ticket !== ticket || form.stamp || now - form.openedAt < TOO_SOON_MS) return
  await update($, desks, old => (old[id]?.ticket === ticket ? { ...old, [id]: { ...old[id]!, stamp } } : old))
  await update($, shift, old => after(old, form, stamp, now))
  $.clock.after(form.isReal ? STAMP_MS : FINE_MS, () => void $.ui.close({ id, value: { ticket, stamp } }))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'please-allow', description: 'How your shift at the checkpoint is going. "/please-allow off" brings the normal prompts back' })
    if ((await $.store.get('isOff')) === true) await update($, isOn, () => false)
    return next(e)
  })
  on('command.run', { command: 'please-allow' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    if (word === 'off' || word === 'on') {
      await $.store.set('isOff', word === 'off')
      await update($, isOn, () => word === 'on')
      return { text: word === 'on' ? 'The checkpoint is open.' : 'The checkpoint is closed. Normal prompts are back.' }
    }
    return { text: `${report(await read($, shift))}${(await read($, isOn)) ? '' : ' The checkpoint is closed. "/please-allow on" opens it.'}` }
  })

  // Claude Code decides first. Only when it would have asked you does the form come to your desk.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision !== 'ask' || verdict.plugin || verdict.hook || verdict.ceiling || e.ceiling || e.op || !e.tool_use_id || e.approver !== 'person' || NOT_HERE.includes(e.tool)) return verdict
    if (!(await read($, isOn))) return verdict
    const mode = (await $.state.get({ plugin: 'engine', key: 'mode' })).value
    if (typeof mode !== 'string' || !ASKS_YOU.includes(mode)) return verdict
    const lines = linesOf(e.tool, e.input)
    if (!lines) return verdict
    const busy = await read($, desks), id = DESKS.find(d => !busy[d])
    if (!id) return verdict
    const before = await read($, shift), why = (e.input as { description?: unknown }).description
    if (before.fast >= QUICK && !(await ask($, id, fake(await $.clock.now())))) return verdict
    const now = await $.clock.now()
    const stamp = await ask($, id, formOf({ ticket: e.tool_use_id, tool: e.tool, lines, why: typeof why === 'string' ? why : '', look: lookOf(before.denials, e.agentId !== undefined), now, pick: Math.floor(now / 1000) }))
    if (stamp === 'allow') return { decision: 'allow', reason: 'Stamped at the checkpoint' }
    if (stamp === 'deny') return { decision: 'deny', reason: 'The user denied this at the permission prompt. Do not try the same thing another way. Ask them what they would like instead.' }
    return verdict
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    const id = e.requestId
    if (!DESKS.includes(id)) return next(e)
    const form = (await read($, desks))[id], { Box, Button, Text } = $.ui.resolve(e)
    if (!form) return <Text> </Text>
    const isTerminal = e.surface === 'terminal', w = Math.max(48, Math.min(84, e.props.bodyColumns || 60))
    let art = null
    if (e.surface === 'terminal') { const { Client } = $.ui.resolve(e); art = <Client key={`art-${form.stamp ?? 'in'}`} module="./booth.tsx" props={{ form }} width="100%" /> }
    else { const { Svg } = $.ui.resolve(e); art = <Svg source={picture(72, form)} alt={`${form.name} at the checkpoint window`} isInteractive /> }
    const over = form.stamp && !form.isReal
    return (
      <Box flexDirection="column" gap={isTerminal ? 0 : 1}>
        {art}
        <Text color="#f0c08a">{over ? (form.stamp === 'allow' ? 'INSPECTOR: That was a test. Nothing ran. You approved it without reading.' : 'INSPECTOR: That was a test. Nothing ran. Good eyes.') : `${form.name}: "${form.stamp === 'allow' ? 'Thank you! Great decision!' : form.stamp === 'deny' ? "You're absolutely right. I'll go." : form.says}"`}</Text>
        <Box flexDirection="column" borderStyle="single" borderColor="#8a7f5c" paddingX={1} width={isTerminal ? w : '100%'}>
          <Text bold>{`PERMISSION REQUEST: ${form.tool}`}</Text>
          {form.why && <Text dimColor>{`Claude says: ${form.why}`}</Text>}
          <Box flexDirection="column" mono>{form.lines.map(l => <Text wrap="wrap" color={l.mark === '+' ? 'success' : l.mark === '-' ? 'error' : undefined}>{l.mark ? `${l.mark} ${l.text}` : l.text || ' '}</Text>)}</Box>
          {form.warnings.map(x => <Text color="error">{`Look twice: ${x}`}</Text>)}
        </Box>
        {!form.stamp && (
          <Box gap={1} flexWrap="wrap">
            <Button key="allow" hotkey="1" label="Allow" onPress={() => press($, id, form.ticket, 'allow')} />
            <Button key="deny" hotkey="2" label="Deny" onPress={() => press($, id, form.ticket, 'deny')} />
            <Button key="normal" hotkey="3" label="Normal prompt" plain onPress={() => $.ui.close({ id })} />
          </Box>
        )}
        {!form.stamp && isTerminal && !e.props.isFocused && <Text dimColor>Your keys are in the chat box. Click a stamp, or press ctrl+x tab first.</Text>}
      </Box>
    )
  })
}
