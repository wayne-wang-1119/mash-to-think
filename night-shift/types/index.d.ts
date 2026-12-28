/** Moves on whenever there is a new picture to show. */
export type Picture = number

declare module 'claude-code' {
  interface PluginState {
    'night-shift': { picture: Picture; isOff: boolean }
  }
}
