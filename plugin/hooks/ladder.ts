export const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type Level = (typeof LEVELS)[number]

/** The keyword Claude Code itself looks for; one is as good as many. */
export const ULTRA = 'ultrathink'
const RUNGS: readonly string[] = [...LEVELS, ULTRA]

export const isLevel = (value: unknown): value is Level =>
  LEVELS.some(level => level === value)

/** Walks from `base` to the top, back down to the bottom, and so on. */
export function walk(base: Level, taps: number) {
  let at = RUNGS.indexOf(base)
  let sign: 1 | -1 = 1
  for (let i = 0; i < taps; i++) {
    if (at + sign < 0 || at + sign >= RUNGS.length) sign = sign === 1 ? -1 : 1
    at += sign
  }
  return { rung: RUNGS[at] ?? base, sign }
}

/** The level a rung is sent at. */
export const levelOf = (rung: string): Level => (isLevel(rung) ? rung : 'max')

/** "fix this ++" is two taps. "C++" is not. */
export function typedTaps(text: string) {
  const match = /\s(\++)\s*$/.exec(text)
  if (!match?.[1] || !text.slice(0, match.index).trim()) return { text, taps: 0 }
  return { text: text.slice(0, match.index), taps: match[1].length }
}

export const COLORS: Record<string, string> = {
  low: '#5fb98a', medium: '#3fae66', high: '#d9a400',
  xhigh: '#f08a24', max: '#ee4b4b', [ULTRA]: '#b06cff',
}
