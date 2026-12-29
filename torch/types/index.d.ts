/** One thing the person said, with everything Claude did about it. */
export type Entry = { id: string; text: string; replies: number; tokens: number }

declare module 'claude-code' {
  interface PluginState {
    torch: { entries: Entry[]; marks: string[]; isBusy: boolean; isArmed: boolean; note: string }
  }
}
