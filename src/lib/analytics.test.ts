import { describe, expect, it } from 'vitest'
import {
  applyFilter,
  cadenceSeries,
  efficiencySeries,
  goalForDate,
  load,
  missedRunDays,
  paceSeries,
  painSeries,
  painWarning,
  roundsSeries,
  rpeSeries,
  runStreak,
  weekSummaries,
  type WeekSummary,
} from './analytics'
import { addDays } from './dates'
import type { Goal, Session, SessionType } from './types'

let seq = 0
function base(date: string, type: SessionType, extra: Partial<Session> = {}): Session {
  seq += 1
  const stamp = `2026-01-01T00:00:00.${String(seq).padStart(3, '0')}Z`
  return {
    id: `s${seq}`, date, type, status: 'done',
    created_at: stamp, updated_at: stamp, deleted_at: null, dirty: 0,
    ...extra,
  }
}
/** done easy run at 9:00/km, rpe 4, no pain */
const r = (date: string, km: number, extra: Partial<Session> = {}) =>
  base(date, 'easy', { distance_km: km, duration_sec: km * 540, rpe: 4, knee_pain: 0, calf_pain: 0, ...extra })
/** done non-run session */
const x = (date: string, type: SessionType, min: number, rpe: number | undefined, extra: Partial<Session> = {}) =>
  base(date, type, { duration_sec: min * 60, rpe, ...extra })
const skipped = (date: string, type: SessionType) => base(date, type, { status: 'skipped' })

const goal = (over: Partial<Goal> = {}): Goal => ({
  id: `g${++seq}`, effective_from: '2026-11-01', runs_per_week: 3, km_per_week: 20,
  run_days: [1, 3, 6], sessions_per_week: 10, zones: {},
  created_at: 'c', updated_at: 'u', deleted_at: null, dirty: 0,
  ...over,
})

const TODAY = '2026-12-04' // Friday, week of 2026-11-30
/** weeks ascending, the last one being TODAY's week, each with the given run count vs a 3-run goal */
function weeks(...runs: number[]): WeekSummary[] {
  const g = goal()
  return runs.map((n, i) => ({
    weekStart: addDays('2026-11-30', (i - runs.length + 1) * 7),
    sessions: n, runs: n, km: 0, longestKm: 0, minutes: 0, load: 0,
    minutesByCategory: { run: 0, strength: 0, cardio: 0, recovery: 0, other: 0 },
    loadByCategory: { run: 0, strength: 0, cardio: 0, recovery: 0, other: 0 },
    goal: g, volumeFlag: false, loadFlag: false,
  }))
}

describe('filter and load', () => {
  it('filters by category and type', () => {
    const all = [r('2026-12-01', 5), x('2026-12-01', 'push', 50, 7), x('2026-12-01', 'other', 10, 3)]
    expect(applyFilter(all, 'all')).toHaveLength(3)
    expect(applyFilter(all, 'cat:run')).toHaveLength(1)
    expect(applyFilter(all, 'cat:strength')).toHaveLength(1)
    expect(applyFilter(all, 'type:other')).toHaveLength(1)
    expect(applyFilter(all, 'cat:other')).toHaveLength(1)
  })

  it('computes load as minutes × rpe', () => {
    expect(load(x('2026-12-01', 'push', 50, 7))).toBe(350)
    expect(load(x('2026-12-01', 'mobility', 20, undefined))).toBe(0)
    expect(load(skipped('2026-12-01', 'pull'))).toBe(0)
  })
})

describe('goalForDate', () => {
  const g1 = goal({ effective_from: '2026-11-01', runs_per_week: 3 })
  const g2 = goal({ effective_from: '2026-12-07', runs_per_week: 4 })

  it('picks the latest goal in effect', () => {
    expect(goalForDate([g1, g2], '2026-12-06')?.runs_per_week).toBe(3)
    expect(goalForDate([g2, g1], '2026-12-07')?.runs_per_week).toBe(4)
    expect(goalForDate([g1], '2026-10-31')).toBeUndefined()
  })

  it('ignores deleted goals', () => {
    expect(goalForDate([g1, { ...g2, deleted_at: 'x' }], '2026-12-08')?.runs_per_week).toBe(3)
  })
})

describe('weekSummaries', () => {
  it('flags a volume jump above 15%', () => {
    const w = weekSummaries([r('2026-11-24', 20), r('2026-12-01', 23.5)], [], '2026-11-24', '2026-12-06')
    expect(w.map((s) => s.weekStart)).toEqual(['2026-11-23', '2026-11-30'])
    expect(w.map((s) => s.volumeFlag)).toEqual([false, true])
    const flat = weekSummaries([r('2026-11-24', 20), r('2026-12-01', 23)], [], '2026-11-24', '2026-12-06')
    expect(flat[1].volumeFlag).toBe(false)
  })

  it('sums load and minutes per category, ignoring skipped and deleted', () => {
    const [w] = weekSummaries(
      [
        x('2026-12-01', 'push', 50, 7),
        x('2026-12-02', 'jump_rope', 40, 6),
        r('2026-12-03', 5),
        skipped('2026-12-04', 'pull'),
        { ...x('2026-12-05', 'legs', 60, 8), deleted_at: 'x' },
      ],
      [], '2026-12-01', '2026-12-01',
    )
    expect(w.sessions).toBe(3)
    expect(w.runs).toBe(1)
    expect(w.km).toBe(5)
    expect(w.loadByCategory.strength).toBe(350)
    expect(w.loadByCategory.cardio).toBe(240)
    expect(w.loadByCategory.run).toBe(180) // 45 min × 4
    expect(w.load).toBe(770)
    expect(w.minutesByCategory.strength).toBe(50)
    expect(w.minutes).toBe(135)
  })

  it('flags a load jump above 15%', () => {
    const w = weekSummaries([x('2026-11-24', 'push', 50, 6), x('2026-12-01', 'push', 50, 7)], [], '2026-11-24', '2026-12-01')
    expect(w[1].loadFlag).toBe(true) // 350 > 300 × 1.15
  })

  it('tracks the longest run and empty weeks', () => {
    const w = weekSummaries([r('2026-11-24', 12), r('2026-11-29', 16), r('2026-12-08', 5)], [], '2026-11-24', '2026-12-08')
    expect(w.map((s) => s.longestKm)).toEqual([16, 0, 5])
    expect(w[1].sessions).toBe(0)
  })

  it('applies a goal set mid-week to that week', () => {
    const g = goal({ effective_from: '2026-12-09', runs_per_week: 4 })
    const [w] = weekSummaries([], [g], '2026-12-07', '2026-12-07')
    expect(w.goal?.runs_per_week).toBe(4)
  })
})

describe('runStreak', () => {
  it('skips the current week while it is still in progress', () => {
    expect(runStreak(weeks(3, 3, 2), TODAY)).toBe(2)
  })

  it('counts the current week once met', () => {
    expect(runStreak(weeks(3, 3, 3), TODAY)).toBe(3)
  })

  it('stops at the first missed week', () => {
    expect(runStreak(weeks(3, 2, 3, 1), TODAY)).toBe(1)
    expect(runStreak([], TODAY)).toBe(0)
  })

  it('breaks on a week without a goal', () => {
    const w = weeks(3, 3)
    w[0].goal = undefined
    expect(runStreak(w, TODAY)).toBe(1)
  })
})

describe('missedRunDays', () => {
  const g = goal({ effective_from: '2026-11-01', run_days: [1, 3, 6] }) // Tue, Thu, Sun

  it('counts run days without a run, from the first session on', () => {
    // goal starts in November, but logging only starts on 2026-12-01
    const missed = missedRunDays([r('2026-12-01', 5), x('2026-12-03', 'push', 50, 7)], [g], TODAY)
    expect(missed).toEqual(['2026-12-03'])
  })

  it('treats a skipped run as missed and never counts today', () => {
    const missed = missedRunDays([r('2026-12-01', 5), skipped('2026-12-03', 'easy')], [g], '2026-12-03')
    expect(missed).toEqual([])
    expect(missedRunDays([r('2026-12-01', 5), skipped('2026-12-03', 'easy')], [g], TODAY)).toEqual(['2026-12-03'])
  })

  it('returns nothing without goals or sessions', () => {
    expect(missedRunDays([r('2026-12-01', 5)], [], TODAY)).toEqual([])
    expect(missedRunDays([], [g], TODAY)).toEqual([])
  })
})

describe('painWarning', () => {
  it('warns on high pain', () => {
    expect(painWarning([r('2026-12-01', 5, { knee_pain: 4 })])).toEqual({ part: 'knee', reason: 'high' })
    expect(painWarning([x('2026-12-01', 'legs', 50, 7, { calf_pain: 5, knee_pain: 0 })])).toEqual({ part: 'calf', reason: 'high' })
  })

  it('warns on two rises in a row, across session types', () => {
    const s = [
      r('2026-12-01', 5, { calf_pain: 1 }),
      x('2026-12-02', 'jump_rope', 40, 6, { calf_pain: 2, knee_pain: 0 }),
      x('2026-12-02', 'push', 50, 7), // no pain value, ignored
      r('2026-12-03', 5, { calf_pain: 3 }),
    ]
    expect(painWarning(s)).toEqual({ part: 'calf', reason: 'rising' })
  })

  it('does not warn on one rise or a flat line', () => {
    expect(painWarning([r('2026-12-01', 5, { calf_pain: 2 }), r('2026-12-02', 5, { calf_pain: 2 }), r('2026-12-03', 5, { calf_pain: 3 })])).toBeNull()
    expect(painWarning([r('2026-12-01', 5, { knee_pain: 1 }), r('2026-12-02', 5, { knee_pain: 2 })])).toBeNull()
    expect(painWarning([x('2026-12-01', 'push', 50, 7)])).toBeNull()
  })

  it('orders by date, not by insertion', () => {
    const s = [r('2026-12-03', 5, { knee_pain: 3 }), r('2026-12-01', 5, { knee_pain: 1 }), r('2026-12-02', 5, { knee_pain: 2 })]
    expect(painWarning(s)).toEqual({ part: 'knee', reason: 'rising' })
  })

  it('lets high beat rising', () => {
    const s = [
      r('2026-12-01', 5, { knee_pain: 0, calf_pain: 0 }),
      r('2026-12-02', 5, { knee_pain: 1, calf_pain: 0 }),
      r('2026-12-03', 5, { knee_pain: 2, calf_pain: 6 }),
    ]
    expect(painWarning(s)).toEqual({ part: 'calf', reason: 'high' })
  })

  it('ignores skipped sessions', () => {
    expect(painWarning([{ ...r('2026-12-01', 5, { knee_pain: 7 }), status: 'skipped' }])).toBeNull()
  })
})

describe('series', () => {
  const s = [
    r('2026-12-03', 5, { duration_sec: 2700, avg_hr: 150, cadence: 160 }),
    base('2026-12-01', 'tempo', { distance_km: 3, duration_sec: 1410, rpe: 7, knee_pain: 0, calf_pain: 0 }),
    x('2026-12-02', 'jump_rope', 40, 6, { rounds: 5, knee_pain: 0, calf_pain: 2 }),
    x('2026-12-02', 'push', 50, 7),
  ]

  it('builds pace per run, sorted by date', () => {
    expect(paceSeries(s)).toEqual([
      { date: '2026-12-01', type: 'tempo', pace: 470 },
      { date: '2026-12-03', type: 'easy', pace: 540 },
    ])
  })

  it('builds efficiency from easy runs with HR only', () => {
    const e = efficiencySeries(s)
    expect(e).toHaveLength(1)
    expect(e[0].mpb).toBeCloseTo(5000 / (45 * 150), 4)
    expect(efficiencySeries([r('2026-12-01', 5)])).toEqual([])
  })

  it('builds the other series from sessions that have the value', () => {
    expect(cadenceSeries(s)).toEqual([{ date: '2026-12-03', cadence: 160 }])
    expect(roundsSeries(s)).toEqual([{ date: '2026-12-02', rounds: 5 }])
    expect(rpeSeries(s).map((p) => p.rpe)).toEqual([7, 6, 7, 4])
    expect(painSeries(s).map((p) => p.type)).toEqual(['tempo', 'jump_rope', 'easy'])
  })
})
