import { describe, expect, it } from 'vitest'
import { diffDays } from '../lib/dates'
import type { Goal, Session, SessionType } from '../lib/types'
import { bigGoalProgress, formatDay, historyWeeks } from './summary'

let seq = 0
function s(date: string, type: SessionType, extra: Partial<Session> = {}): Session {
  seq += 1
  const stamp = `2026-01-01T00:00:00.${String(seq).padStart(3, '0')}Z`
  return {
    id: `s${seq}`, date, type, status: 'done', duration_sec: 1800, rpe: 5,
    created_at: stamp, updated_at: stamp, deleted_at: null, dirty: 0, ...extra,
  }
}
const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 'g', effective_from: '2026-11-01', runs_per_week: 3, km_per_week: 20, run_days: [1, 3, 6],
  sessions_per_week: 10, zones: {}, created_at: 'c', updated_at: 'u', deleted_at: null, dirty: 0, ...over,
})

describe('diffDays', () => {
  it('counts calendar days', () => {
    expect(diffDays('2026-12-05', '2026-12-31')).toBe(26)
    expect(diffDays('2026-12-31', '2027-01-01')).toBe(1)
    expect(diffDays('2026-12-05', '2026-12-01')).toBe(-4)
  })
})

describe('bigGoalProgress', () => {
  const sessions = [
    s('2026-11-29', 'long', { distance_km: 16 }),
    s('2026-12-03', 'easy', { distance_km: 5 }),
    s('2026-12-04', 'long', { distance_km: 30, status: 'skipped' }),
    s('2026-12-05', 'long', { distance_km: 40, deleted_at: 'x' }),
  ]

  it('compares the longest real run with the target', () => {
    const p = bigGoalProgress(sessions, goal({ big_goal_km: 26, big_goal_deadline: '2026-12-31' }), '2026-12-05')
    expect(p).toEqual({ targetKm: 26, longestKm: 16, pct: (16 / 26) * 100, daysLeft: 26 })
  })

  it('caps at 100% and reports overdue as negative days', () => {
    const p = bigGoalProgress(sessions, goal({ big_goal_km: 10, big_goal_deadline: '2026-12-01' }), '2026-12-05')
    expect(p?.pct).toBe(100)
    expect(p?.daysLeft).toBe(-4)
  })

  it('is null without a big goal, and has no deadline when none is set', () => {
    expect(bigGoalProgress(sessions, goal(), '2026-12-05')).toBeNull()
    expect(bigGoalProgress(sessions, undefined, '2026-12-05')).toBeNull()
    expect(bigGoalProgress([], goal({ big_goal_km: 26 }), '2026-12-05')).toMatchObject({ longestKm: 0, daysLeft: null })
  })
})

describe('historyWeeks', () => {
  it('groups newest week first, newest day first, with missed run days', () => {
    const g = goal({ run_days: [1, 3, 6] }) // Tue, Thu, Sun
    const sessions = [
      s('2026-11-24', 'easy', { distance_km: 5 }), // Tue, week of 11-23
      s('2026-12-01', 'easy', { distance_km: 5 }), // Tue, week of 11-30
      s('2026-12-03', 'push'), // Thu: not a run, so Thu is missed
      s('2026-12-03', 'jump_rope', { status: 'skipped' }),
      s('2026-12-02', 'pull', { deleted_at: 'x' }),
    ]
    const weeks = historyWeeks(sessions, [g], '2026-12-05')

    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-11-30', '2026-11-23'])
    const [current, previous] = weeks
    expect(current.items.map((i) => (i.kind === 'missed' ? `missed ${i.date}` : `${i.session.date} ${i.session.type}`))).toEqual([
      '2026-12-03 jump_rope',
      '2026-12-03 push',
      'missed 2026-12-03',
      '2026-12-01 easy',
    ])
    expect(current.summary.sessions).toBe(2) // skipped not counted
    expect(previous.items.map((i) => i.kind)).toContain('missed') // Thu 11-26 and Sun 11-29
  })

  it('is empty with no sessions', () => {
    expect(historyWeeks([], [goal()], '2026-12-05')).toEqual([])
  })
})

describe('formatDay', () => {
  it('formats in the chosen language without shifting the day', () => {
    expect(formatDay('2026-12-01', 'id')).toMatch(/1 Des/)
    expect(formatDay('2026-12-01', 'en')).toMatch(/1 Dec/)
    expect(formatDay('2026-12-01', 'en', true)).toMatch(/Tue/)
  })
})
