/** Who he is pretending to be. */
export type Look = 'plain' | 'mustache' | 'doctor' | 'coat'
export type Stamp = 'allow' | 'deny'
/** One request at the desk. */
export type Form = {
  /** The call this form is about. A stamp counts for this one alone. */
  ticket: string
  /** False for the inspector's fake, which is connected to nothing. */
  isReal: boolean
  tool: string
  /** Everything that would run or change, in full. */
  lines: { text: string; mark: '' | '+' | '-' }[]
  why: string
  warnings: string[]
  look: Look
  name: string
  says: string
  openedAt: number
  stamp: Stamp | null
}
export type Shift = { allowed: number; denied: number; fines: number; caught: number; fast: number; denials: number }

declare module 'claude-code' {
  interface PluginState {
    'please-allow': { desks: Record<string, Form>; shift: Shift; isOn: boolean }
  }
}
