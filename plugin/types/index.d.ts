/** Taps waiting for the next message; `epoch` moves on each time one is sent. */
export type Pick = { taps: number; epoch: number }

declare module 'claude-code' {
  interface PluginState {
    'mash-to-think': {
      /** The session's own level, as its last request had it. */
      base: string | null
      pick: Pick
    }
  }
}
