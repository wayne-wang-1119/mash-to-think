import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionMessage } from 'claude-code'

import type { Entry, Round } from '../types'
import { banner, card, short } from './draw'
import { cardsOf, promptFor, readLevel } from './level'
import { split, tokensOf, without } from './memory'

const PANE = 'torch'
const entries = atom({ plugin: 'torch', key: 'entries' } as const, [] as Entry[])
const marks = atom({ plugin: 'torch', key: 'marks' } as const, [] as string[])
const isBusy = atom({ plugin: 'torch', key: 'isBusy' } as const, false)
const isArmed = atom({ plugin: 'torch', key: 'isArmed' } as const, false)
const note = atom({ plugin: 'torch', key: 'note' } as const, '')
const round = atom({ plugin: 'torch', key: 'round' } as const, null as Round | null)
const isByHand = atom({ plugin: 'torch', key: 'isByHand' } as const, false)
const isLoading = atom({ plugin: 'torch', key: 'isLoading' } as const, false)
/** The fewest messages that make a game. */
const FEWEST = 4
/** The most messages listed at once, newest first. */
const SHOWN = 80

/** What Torch passes to /compact, so an ordinary one is never touched. */
const TAG = 'torch: forget what is on fire'

const list = async ($: EngineInterface): Promise<Entry[]> => {
  const rows = await $.session.messages({ last: 4096 })
  if ('deny' in rows) return []
  return split(rows).parts.flatMap(p => (p.rows[0]!.uuid ? [{ id: p.rows[0]!.uuid, text: p.text, replies: p.rows.filter(m => m.role === 'assistant').length, tokens: tokensOf(p.rows) }] : []))
}
const refresh = async ($: EngineInterface) => {
  const now = await list($), ids = new Set(now.slice(0, -1).map(e => e.id))
  await update($, entries, () => now)
  await update($, marks, old => old.filter(id => ids.has(id)))
  return now
}
const open = ($: EngineInterface) => $.ui.open({ id: PANE, title: 'Torch', columns: 64, backgroundColor: '#17151c' })
const toggle = async ($: EngineInterface, id: string) => {
  await update($, marks, old => (old.includes(id) ? old.filter(x => x !== id) : [...old, id]))
  await update($, isArmed, () => false)
  await update($, note, () => '')
}
/** Makes a level out of this chat. Claude picks what the boss will ask about. */
const play = async ($: EngineInterface) => {
  if (await read($, isLoading)) return
  const cards = cardsOf((await refresh($)).slice(0, -1))
  await update($, marks, () => [])
  await update($, isArmed, () => false)
  await update($, isByHand, () => false)
  await update($, round, () => null)
  if (cards.length < FEWEST) return void (await update($, note, () => `Say ${FEWEST - cards.length} more things to Claude first. The game is made of your messages.`))
  await update($, note, () => '')
  await update($, isLoading, () => true)
  const made = await $.model.complete({ model: 'haiku', prompt: promptFor(cards), maxTokens: 900 }).catch(() => null)
  const level = readLevel(cards, made?.isAnswered ? made.text : '')
  const seed = await $.clock.now()
  await update($, round, () => ({ seed, level, isOver: false }))
  await update($, isLoading, () => false)
}
/** Claude forgets the picked messages, and what it did about them. The hook on session.compact does the work. */
const burn = async ($: EngineInterface) => {
  await update($, isArmed, () => false)
  await update($, note, () => 'Burning...')
  // A session in the app only compacts through its own command.
  await $.command.run({ command: 'compact', args: TAG }).catch(() => update($, note, () => "Couldn't burn that. Nothing was lost. Try again in a moment."))
  // The hook never answered: something above Torch skipped it, and PreCompact in hooks.json called the whole thing off.
  await update($, note, old => (old === 'Burning...' ? 'Torch is blocked on this account. Nothing was burned.' : old))
  await refresh($)
}
const forget = async ($: EngineInterface, rows: readonly SessionMessage[]) => {
  // Picked at the last moment, from the chat exactly as it stands.
  const now = await refresh($), chosen = new Set(await read($, marks)), gone = now.filter(e => chosen.has(e.id))
  const left = without(rows, now.flatMap((e, i) => (chosen.has(e.id) ? [{ fromEnd: now.length - 1 - i, text: e.text }] : [])))
  if ('skip' in left) await update($, note, () => left.skip)
  else {
    await update($, marks, () => [])
    await update($, round, () => null)
    await update($, note, () => `What messages? Claude forgot ${gone.length}, about ${short(gone.reduce((n, e) => n + e.tokens, 0))} tokens.`)
  }
  return left
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'torch', description: 'Pick messages for Claude to forget. "/torch idk" picks every message with idk, "/torch burn" forgets them' })
    const started = await next(e)
    await refresh($)
    if ((await $.store.get('isOff')) !== true) void open($)
    return started
  })
  on('command.run', { command: 'torch' }, async ($, e) => {
    const words = e.args.trim().toLowerCase()
    if (words === 'burn') {
      // The chat can only change once this command is over.
      $.clock.after(50, () => void burn($))
      return { text: 'Burning.' }
    }
    await $.store.set('isOff', false)
    const now = await refresh($)
    await update($, note, () => '')
    void open($)
    await update($, isByHand, () => words !== '')
    if (!words) return { text: 'Torch is open in the side panel. Press Play.' }
    const found = now.slice(0, -1).filter(x => x.text.toLowerCase().includes(words)).map(x => x.id)
    await update($, marks, old => [...new Set([...old, ...found])])
    return { text: found.length ? `${found.length} on fire. "/torch burn" makes Claude forget them.` : `No message says "${words}".` }
  })
  // The game says how it went. Only messages that were really in it can be marked.
  on('ui.message', { element: 'arcade' }, async ($, e, next) => {
    const now = await read($, round), burned = (e.data as { result?: { burned?: unknown } } | null)?.result?.burned
    if (!now || now.isOver || !Array.isArray(burned)) return next(e)
    await update($, marks, () => now.level.cards.map(c => c.id).filter(id => burned.includes(id)))
    await update($, round, old => (old ? { ...old, isOver: true } : old))
    return {}
  })
  on('ui.close', { id: PANE }, async ($, e, next) => {
    if (e.origin.kind === 'person') await $.store.set('isOff', true)
    return next(e)
  })
  on('session.compact', ($, e, next) => (e.instructions?.trim() === TAG && e.agentId === undefined && e.trigger !== 'precompute' ? forget($, e.messages) : next(e)))

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isBusy, () => true)
      await update($, note, old => (old === 'Burning...' ? old : ''))
      await update($, isArmed, () => false)
    }
    return next(e)
  })
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined) {
      await update($, isBusy, () => false)
      await refresh($)
    }
    return done
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const all = await read($, entries), lit = new Set(await read($, marks)), busy = await read($, isBusy), armed = await read($, isArmed), said = await read($, note)
    const now = await read($, round), hand = await read($, isByHand), loading = await read($, isLoading), hasGame = e.surface === 'terminal' || e.surface === 'desktop'
    const { Box, Button, Text, Svg } = $.ui.resolve(e)
    const picked = all.filter(x => lit.has(x.id)), sum = (xs: Entry[]) => xs.reduce((n, x) => n + x.tokens, 0)
    // Claude always keeps the newest message, so it is not offered.
    const offered = all.slice(0, -1).reverse(), isPlain = e.surface === 'terminal'
    const w = Math.max(240, Math.min(900, Math.round((e.viewport?.columns ?? e.props.bodyColumns) * 7.2) - 28))
    const words = said || (picked.length ? `${picked.length} on fire, about ${short(sum(picked))} tokens` : offered.length ? 'Pick a message to torch it' : 'Nothing to torch yet')
    const ones = picked.length === 1 ? 'this message' : `these ${picked.length} messages`
    const warning = busy ? 'Claude is working. You can burn these when it finishes.' : `Claude will forget ${ones} and everything it did about ${picked.length === 1 ? 'it' : 'them'}. Your files stay as they are. You can't undo this.`
    if ((e.surface === 'terminal' || e.surface === 'desktop') && now) {
      const { Client } = $.ui.resolve(e)
      // Room is kept below for what comes after the game, so nothing jumps.
      const rows = Math.max(20, Math.min(e.viewport?.rows ?? 99, e.props.scroll.bodyRows) - 6)
      return (
        <Box flexDirection="column">
          <Client key="arcade" module="./arcade.tsx" props={{ level: now.level, seed: now.seed, rows }} width="100%" />
          {now.isOver && <Text>{armed ? warning : picked.length ? `You burned ${picked.length}, about ${short(sum(picked))} tokens. Make it real?` : 'You burned nothing. Brave.'}</Text>}
          {now.isOver && (
            <Box gap={1} flexWrap="wrap">
              {picked.length > 0 && !armed && <Button key="arm" variant="primary" onPress={() => update($, isArmed, () => true)}>Make Claude forget</Button>}
              {armed && !busy && <Button key="burn" variant="primary" onPress={() => void burn($)}>Burn it for real</Button>}
              {armed ? <Button key="back" onPress={() => update($, isArmed, () => false)}>Go back</Button> : <Button key="play" onPress={() => void play($)}>Play again</Button>}
            </Box>
          )}
        </Box>
      )
    }
    if (hasGame && !hand) {
      return (
        <Box flexDirection="column" gap={1}>
          {isPlain ? <Text bold color="#ef8a35">TORCH</Text> : <Svg source={banner(w, sum(all), 0, 0, said || 'Your chat is the level.')} alt="Torch" width={w} />}
          {said ? <Text>{said}</Text> : <Text>Your own messages fall on you. Burn the noise and keep what you'll ask about later. At the end, Claude can forget what you burned for real.</Text>}
          {loading ? <Text dimColor>Claude is reading your chat to make the level...</Text> : (
            <Box gap={1} flexWrap="wrap">
              <Button key="play" variant="primary" onPress={() => void play($)}>Play</Button>
              <Button key="hand" onPress={() => update($, isByHand, () => true)}>Pick by hand</Button>
            </Box>
          )}
        </Box>
      )
    }
    return (
      <Box flexDirection="column" gap={1}>
        {isPlain ? <Text bold>{words}</Text> : <Svg source={banner(w, sum(all), sum(picked), picked.length, said || (offered.length ? '' : 'Nothing to torch yet.'))} alt={words} width={w} />}
        {picked.length > 0 && !armed && (
          <Box gap={1} flexWrap="wrap">
            <Button key="arm" variant="primary" onPress={() => update($, isArmed, () => true)}>Make Claude forget</Button>
            <Button key="clear" onPress={() => update($, marks, () => [])}>Put it out</Button>
          </Box>
        )}
        {picked.length > 0 && armed && (
          <Box flexDirection="column" gap={1}>
            <Text>{warning}</Text>
            <Box gap={1} flexWrap="wrap">
              {!busy && <Button key="burn" variant="primary" onPress={() => void burn($)}>Burn it</Button>}
              <Button key="back" onPress={() => update($, isArmed, () => false)}>Go back</Button>
            </Box>
          </Box>
        )}
        {offered.slice(0, SHOWN).map(x => {
          const label = `${lit.has(x.id) ? 'Torched: ' : ''}${x.text.replace(/\s+/g, ' ').slice(0, 90)}`
          return isPlain
            ? <Button key={x.id} label={label} plain dimColor={lit.has(x.id)} onPress={() => toggle($, x.id)} />
            : <Button key={x.id} label={label} plain onPress={() => toggle($, x.id)}><Svg source={card(w, x, lit.has(x.id))} alt={label} width={w} /></Button>
        })}
        {offered.length > SHOWN && <Text dimColor>{`${offered.length - SHOWN} older messages. Use "/torch word" to pick them.`}</Text>}
      </Box>
    )
  })
}
