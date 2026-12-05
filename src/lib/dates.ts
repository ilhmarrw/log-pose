import type { ISODate } from './types'

const DAY_MS = 86_400_000

export function localDate(now: Date = new Date(), tz = 'Asia/Jakarta'): ISODate {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now)
}

// Date-only math runs on UTC midnight so the device's own timezone can never shift the day.
const toUtc = (d: ISODate) => Date.parse(`${d}T00:00:00Z`)
const fromUtc = (ms: number): ISODate => new Date(ms).toISOString().slice(0, 10)

export const addDays = (d: ISODate, n: number): ISODate => fromUtc(toUtc(d) + n * DAY_MS)

/** Mon=0 … Sun=6 */
export const dayIndex = (d: ISODate): number => (new Date(toUtc(d)).getUTCDay() + 6) % 7

export const weekStart = (d: ISODate): ISODate => addDays(d, -dayIndex(d))

/** Calendar days from a to b (negative when b is earlier). */
export const diffDays = (a: ISODate, b: ISODate): number => Math.round((toUtc(b) - toUtc(a)) / DAY_MS)
