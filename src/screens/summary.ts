import { missedRunDays, weekSummaries, type WeekSummary } from '../lib/analytics'
import { addDays, diffDays, weekStart } from '../lib/dates'
import type { Lang } from '../i18n/dict'
import { isRun, type Goal, type ISODate, type Session } from '../lib/types'

export interface BigGoalProgress {
  targetKm: number
  longestKm: number
  pct: number
  /** null without a deadline; negative once it has passed */
  daysLeft: number | null
}

export function bigGoalProgress(sessions: Session[], goal: Goal | undefined, today: ISODate): BigGoalProgress | null {
  if (!goal?.big_goal_km) return null
  let longestKm = 0
  for (const s of sessions) {
    if (s.deleted_at == null && s.status !== 'skipped' && isRun(s.type)) longestKm = Math.max(longestKm, s.distance_km ?? 0)
  }
  return {
    targetKm: goal.big_goal_km,
    longestKm,
    pct: Math.min(100, (longestKm / goal.big_goal_km) * 100),
    daysLeft: goal.big_goal_deadline ? diffDays(today, goal.big_goal_deadline) : null,
  }
}

export type HistoryItem = { kind: 'session'; session: Session } | { kind: 'missed'; date: ISODate }

export interface HistoryWeek {
  weekStart: ISODate
  summary: WeekSummary
  items: HistoryItem[]
}

const itemDate = (i: HistoryItem) => (i.kind === 'session' ? i.session.date : i.date)

/** Newest day first; on the same day sessions (newest first) come before a missed run. */
function byNewest(a: HistoryItem, b: HistoryItem): number {
  const byDate = itemDate(b).localeCompare(itemDate(a))
  if (byDate !== 0) return byDate
  if (a.kind !== b.kind) return a.kind === 'session' ? -1 : 1
  return a.kind === 'session' && b.kind === 'session' ? b.session.created_at.localeCompare(a.session.created_at) : 0
}

/** Weeks with at least one session or missed run, newest first. Skipped sessions are listed but not counted. */
export function historyWeeks(sessions: Session[], goals: Goal[], today: ISODate): HistoryWeek[] {
  const live = sessions.filter((s) => s.deleted_at == null)
  const items: HistoryItem[] = [
    ...live.map((session): HistoryItem => ({ kind: 'session', session })),
    ...missedRunDays(sessions, goals, today).map((date): HistoryItem => ({ kind: 'missed', date })),
  ]
  if (items.length === 0) return []

  const byWeek = new Map<ISODate, HistoryItem[]>()
  for (const item of items) {
    const ws = weekStart(itemDate(item))
    byWeek.set(ws, [...(byWeek.get(ws) ?? []), item])
  }
  const first = items.reduce((m, i) => (itemDate(i) < m ? itemDate(i) : m), itemDate(items[0]))

  return weekSummaries(sessions, goals, first, today)
    .reverse()
    .flatMap((summary) => {
      const weekItems = byWeek.get(summary.weekStart)
      return weekItems ? [{ weekStart: summary.weekStart, summary, items: weekItems.sort(byNewest) }] : []
    })
}

export const LOCALE: Record<Lang, string> = { id: 'id-ID', en: 'en-GB' }

/** "1 Des" or, with weekday, "Sel, 1 Des". Parsed as UTC so the day never shifts. */
export function formatDay(d: ISODate, lang: Lang, weekday = false): string {
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: 'numeric',
    month: 'short',
    weekday: weekday ? 'short' : undefined,
    timeZone: 'UTC',
  }).format(new Date(`${d}T00:00:00Z`))
}

export const formatWeek = (start: ISODate, lang: Lang) => `${formatDay(start, lang)} – ${formatDay(addDays(start, 6), lang)}`
