import { addDays, dayIndex, weekStart } from './dates'
import { paceSecPerKm } from './pace'
import {
  TYPES,
  categoryOf,
  isRun,
  type Category,
  type Goal,
  type ISODate,
  type RunType,
  type Session,
  type SessionType,
} from './types'

export const PAIN_THRESHOLD = 4
export const VOLUME_JUMP = 0.15

// `other` is both a category and a type, hence the prefixes.
export type Filter = 'all' | `cat:${Category}` | `type:${SessionType}`

const notDeleted = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => r.deleted_at == null)

/** Sessions that actually happened: not deleted, not skipped. */
const active = (sessions: Session[]) => sessions.filter((s) => s.deleted_at == null && s.status !== 'skipped')

const byTime = (a: Session, b: Session) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)

const sorted = (sessions: Session[]) => active(sessions).sort(byTime)

export function applyFilter(sessions: Session[], f: Filter): Session[] {
  if (f === 'all') return sessions
  const [kind, value] = f.split(':') as ['cat' | 'type', string]
  return sessions.filter((s) => (kind === 'cat' ? categoryOf(s.type) === value : s.type === value))
}

export function load(s: Session): number {
  if (s.status === 'skipped' || s.duration_sec == null || s.rpe == null) return 0
  return (s.duration_sec / 60) * s.rpe
}

export function goalForDate(goals: Goal[], d: ISODate): Goal | undefined {
  let best: Goal | undefined
  for (const g of notDeleted(goals)) {
    if (g.effective_from <= d && (!best || g.effective_from > best.effective_from)) best = g
  }
  return best
}

export interface WeekSummary {
  weekStart: ISODate
  sessions: number
  runs: number
  km: number
  longestKm: number
  minutes: number
  load: number
  minutesByCategory: Record<Category, number>
  loadByCategory: Record<Category, number>
  goal?: Goal
  volumeFlag: boolean
  loadFlag: boolean
}

const perCategory = () =>
  Object.fromEntries(Object.keys(TYPES).map((c) => [c, 0])) as Record<Category, number>

const jumped = (now: number, prev: number) => prev > 0 && now > prev * (1 + VOLUME_JUMP)

export function weekSummaries(sessions: Session[], goals: Goal[], from: ISODate, to: ISODate): WeekSummary[] {
  const buckets = new Map<ISODate, Session[]>()
  for (const s of active(sessions)) {
    const ws = weekStart(s.date)
    const list = buckets.get(ws)
    if (list) list.push(s)
    else buckets.set(ws, [s])
  }

  const out: WeekSummary[] = []
  const last = weekStart(to)
  for (let ws = weekStart(from); ws <= last; ws = addDays(ws, 7)) {
    const w: WeekSummary = {
      weekStart: ws, sessions: 0, runs: 0, km: 0, longestKm: 0, minutes: 0, load: 0,
      minutesByCategory: perCategory(), loadByCategory: perCategory(),
      goal: goalForDate(goals, addDays(ws, 6)), volumeFlag: false, loadFlag: false,
    }
    for (const s of buckets.get(ws) ?? []) {
      const cat = categoryOf(s.type)
      const min = (s.duration_sec ?? 0) / 60
      const l = load(s)
      w.sessions += 1
      w.minutes += min
      w.load += l
      w.minutesByCategory[cat] += min
      w.loadByCategory[cat] += l
      if (cat === 'run') {
        const km = s.distance_km ?? 0
        w.runs += 1
        w.km += km
        w.longestKm = Math.max(w.longestKm, km)
      }
    }
    const prev = out.at(-1)
    if (prev) {
      w.volumeFlag = jumped(w.km, prev.km)
      w.loadFlag = jumped(w.load, prev.load)
    }
    out.push(w)
  }
  return out
}

const metGoal = (w: WeekSummary) => w.goal != null && w.runs >= w.goal.runs_per_week

export function runStreak(weeks: WeekSummary[], today: ISODate): number {
  let i = weeks.length - 1
  // The current week is still in progress: it can extend the streak but not break it.
  if (i >= 0 && weeks[i].weekStart === weekStart(today) && !metGoal(weeks[i])) i -= 1
  let n = 0
  for (; i >= 0 && metGoal(weeks[i]); i -= 1) n += 1
  return n
}

export function missedRunDays(sessions: Session[], goals: Goal[], today: ISODate): ISODate[] {
  const liveGoals = notDeleted(goals)
  const liveSessions = notDeleted(sessions)
  if (liveGoals.length === 0 || liveSessions.length === 0) return []

  // Logging started fresh (no backfill): days before the first session are never "missed".
  const firstGoal = liveGoals.reduce((m, g) => (g.effective_from < m ? g.effective_from : m), liveGoals[0].effective_from)
  const firstSession = liveSessions.reduce((m, s) => (s.date < m ? s.date : m), liveSessions[0].date)
  const start = firstGoal > firstSession ? firstGoal : firstSession

  const ranOn = new Set(active(sessions).filter((s) => isRun(s.type)).map((s) => s.date))
  const missed: ISODate[] = []
  for (let d = start; d < today; d = addDays(d, 1)) {
    const g = goalForDate(liveGoals, d)
    if (g?.run_days.includes(dayIndex(d)) && !ranOn.has(d)) missed.push(d)
  }
  return missed
}

type Part = 'knee' | 'calf'
export type PainWarning = { part: Part; reason: 'high' | 'rising' } | null

export function painWarning(sessions: Session[]): PainWarning {
  const ordered = sorted(sessions)
  const values = (part: Part) =>
    ordered.map((s) => s[`${part}_pain`]).filter((v): v is number => v != null)
  const parts: Part[] = ['knee', 'calf']

  for (const part of parts) {
    const v = values(part)
    if (v.length > 0 && v[v.length - 1] >= PAIN_THRESHOLD) return { part, reason: 'high' }
  }
  for (const part of parts) {
    const [a, b, c] = values(part).slice(-3)
    if (c !== undefined && a < b && b < c) return { part, reason: 'rising' }
  }
  return null
}

export const painSeries = (sessions: Session[]) =>
  sorted(sessions)
    .filter((s) => s.knee_pain != null || s.calf_pain != null)
    .map((s) => ({ date: s.date, type: s.type, knee: s.knee_pain, calf: s.calf_pain }))

export const paceSeries = (sessions: Session[]) =>
  sorted(sessions).flatMap((s) => {
    const pace = isRun(s.type) && s.duration_sec != null && s.distance_km != null
      ? paceSecPerKm(s.duration_sec, s.distance_km)
      : null
    return pace == null ? [] : [{ date: s.date, type: s.type as RunType, pace }]
  })

/** Meters per heartbeat on easy runs: same pace at a lower HR means a fitter aerobic base. */
export const efficiencySeries = (sessions: Session[]) =>
  sorted(sessions).flatMap((s) =>
    s.type === 'easy' && s.avg_hr && s.distance_km && s.duration_sec
      ? [{ date: s.date, mpb: (s.distance_km * 1000) / ((s.duration_sec / 60) * s.avg_hr) }]
      : [],
  )

export const cadenceSeries = (sessions: Session[]) =>
  sorted(sessions).flatMap((s) => (s.cadence != null ? [{ date: s.date, cadence: s.cadence }] : []))

export const rpeSeries = (sessions: Session[]) =>
  sorted(sessions).flatMap((s) => (s.rpe != null ? [{ date: s.date, type: s.type, rpe: s.rpe }] : []))

export const hrSeries = (sessions: Session[]) =>
  sorted(sessions).flatMap((s) => (s.avg_hr != null ? [{ date: s.date, type: s.type, hr: s.avg_hr }] : []))

export const roundsSeries = (sessions: Session[]) =>
  sorted(sessions).flatMap((s) => (s.rounds != null ? [{ date: s.date, rounds: s.rounds }] : []))
