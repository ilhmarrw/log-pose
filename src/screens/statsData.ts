import { weekSummaries, type Filter } from '../lib/analytics'
import { addDays, weekStart } from '../lib/dates'
import { TYPES, isRun, type Category, type Goal, type ISODate, type RunType, type Session, type SessionType } from '../lib/types'

export type Range = '4w' | '12w' | 'all'
export const RANGES: Range[] = ['4w', '12w', 'all']

const CATEGORIES = new Set<string>(Object.keys(TYPES))
const ALL_TYPES = new Set<string>(Object.values(TYPES).flat())

export function parseFilter(raw: string | null): Filter {
  if (!raw) return 'all'
  const [kind, value] = raw.split(':')
  if (kind === 'cat' && CATEGORIES.has(value)) return `cat:${value as Category}`
  if (kind === 'type' && ALL_TYPES.has(value)) return `type:${value as SessionType}`
  return 'all'
}

export const parseRange = (raw: string | null): Range => (RANGES.includes(raw as Range) ? (raw as Range) : '12w')

/** Which chart set a filter gets: the overview, the running charts, or the generic per-type charts. */
export function filterKind(f: Filter): 'all' | 'run' | 'other' {
  if (f === 'all') return 'all'
  if (f === 'cat:run') return 'run'
  if (f.startsWith('type:') && isRun(f.slice(5) as SessionType)) return 'run'
  return 'other'
}

const WEEKS: Record<Exclude<Range, 'all'>, number> = { '4w': 4, '12w': 12 }

/** Monday of the first week shown. */
export function rangeStart(range: Range, sessions: Session[], today: ISODate): ISODate {
  const current = weekStart(today)
  if (range !== 'all') return addDays(current, -(WEEKS[range] - 1) * 7)
  if (sessions.length === 0) return current
  return weekStart(sessions.reduce((m, s) => (s.date < m ? s.date : m), sessions[0].date))
}

export interface WeekRow {
  week: ISODate
  sessions: number
  runs: number
  km: number
  longestKm: number
  minutes: number
  load: number
  volumeFlag: boolean
  loadFlag: boolean
  goalSessions?: number
  goalRuns?: number
  goalKm?: number
  /** load_run, load_strength, … and min_run, min_strength, … for stacked bars */
  [perCategory: `load_${string}` | `min_${string}`]: number
}

export function weekRows(sessions: Session[], goals: Goal[], from: ISODate, to: ISODate): WeekRow[] {
  return weekSummaries(sessions, goals, from, to).map((w) => {
    const row: WeekRow = {
      week: w.weekStart,
      sessions: w.sessions,
      runs: w.runs,
      km: w.km,
      longestKm: w.longestKm,
      minutes: w.minutes,
      load: w.load,
      volumeFlag: w.volumeFlag,
      loadFlag: w.loadFlag,
      goalSessions: w.goal?.sessions_per_week,
      goalRuns: w.goal?.runs_per_week,
      goalKm: w.goal?.km_per_week,
    }
    for (const cat of Object.keys(TYPES) as Category[]) {
      row[`load_${cat}`] = w.loadByCategory[cat]
      row[`min_${cat}`] = w.minutesByCategory[cat]
    }
    return row
  })
}

/** One row per run, keyed by its type, so each run type draws as its own line. */
export const paceRows = (series: { date: ISODate; type: RunType; pace: number }[]) =>
  series.map((p) => ({ date: p.date, [p.type]: p.pace }))
