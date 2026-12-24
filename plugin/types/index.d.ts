/** One tap: +1 on the way up, -1 on the way back down. */
export type Shot = { id: number; sign: 1 | -1 }

declare module 'claude-code' {
  interface PluginState {
    mash: {
      /** The session's own level, as its last request had it. */
      base: string | null
      /** Taps waiting for the next message. */
      taps: number
      shots: Shot[]
    }
  }
}
