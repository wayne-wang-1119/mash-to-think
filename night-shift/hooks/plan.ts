// The plan file: a few lines Claude (or you) write, which decide what nobody clicks.
import { RELICS, WEAPONS } from './content'
import type { Relic, Room, Weapon } from './content'

export type Plan = { run: number; cards: (Weapon | Relic)[]; healthy: Room[]; hurt: Room[]; why: string }
const plain = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const CARDS = new Map(Object.entries({ ...WEAPONS, ...RELICS }).flatMap(([k, v]) => [[plain(k), k], [plain(v[0]), k]] as [string, Weapon | Relic][]))
const ROOMS = new Map<string, Room>([['fight', 'fight'], ['elite', 'elite'], ['loot', 'loot'], ['treasure', 'loot'], ['rest', 'rest'], ['boss', 'boss']])

/** Reads what it can and ignores the rest; null when nothing in it decides anything. */
export function readPlan(text: string): Plan | null {
  const line = (name: string) => new RegExp(`^[\\s*-]*${name}\\s*:(.*)$`, 'im').exec(text)?.[1]?.trim() ?? ''
  const list = <T,>(name: string, from: Map<string, T>) => line(name).split(/[,>]/).map(w => from.get(plain(w))).filter((w): w is T => w !== undefined)
  const p: Plan = { run: Number.parseInt(line('run'), 10) || 0, cards: list('cards', CARDS), healthy: list('healthy', ROOMS), hurt: list('hurt', ROOMS), why: line('why').replace(/[^\w.,'\- ]/g, '').replace(/'/g, '’').slice(0, 46) }
  return p.cards.length + p.healthy.length + p.hurt.length ? p : null
}
