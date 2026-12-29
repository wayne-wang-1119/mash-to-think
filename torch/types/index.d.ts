/** One thing the person said, with everything Claude did about it. */
export type Entry = { id: string; text: string; replies: number; tokens: number }

/** The game on screen: the level, and what came of it once it is over. */
export type Round = {
  seed: number
  level: { cards: { id: string; text: string; tokens: number }[]; asks: { id: string; say: string }[]; roast: string }
  isOver: boolean
}

declare module 'claude-code' {
  interface PluginState {
    torch: { entries: Entry[]; marks: string[]; isBusy: boolean; isArmed: boolean; note: string; round: Round | null; isByHand: boolean; isLoading: boolean }
  }
}
