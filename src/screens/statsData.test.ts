import { describe, expect, it } from 'vitest'
import type { Goal, Session, SessionType } from '../lib/types'
import { filterKind, paceRows, parseFilter, parseRange, rangeStart, weekRows } from './statsData'

let seq = 0
function s(date: string, type: SessionType, extra: Partial<Session> = {}): Session {
  seq += 1
  const stamp = `2026-01-01T00:00:00.${String(seq).padStart(3, '0')}Z`
  return {
    id: `s${seq}`, date, type, status: 'done', duration_sec: 3000, rpe: 5,
    created_at: stamp, updated_at: stamp, deleted_at: null, dirty: 0, ...extra,
  }
}
const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 'g', effective_from: '2026-11-01', runs_per_week: 3, km_per_week: 20, run_days: [1, 3, 6],
  sessions_per_week: 7, zones: {}, created_at: 'c', updated_at: 'u', deleted_at: null, dirty: 0, ...over,
})

describe('parsing the URL', () => {
  it('accepts valid filters and falls back to all', () => {
    expect(parseFilter('cat:run')).toBe('cat:run')
    expect(parseFilter('type:jump_rope')).toBe('type:jump_rope')
    expect(parseFilter('type:other')).toBe('type:other')
    expect(parseFilter('cat:swim')).toBe('all')
    expect(parseFilter('run')).toBe('all')
    expect(parseFilter(null)).toBe('all')
  })

  it('accepts valid ranges and falls back to 12 weeks', () => {
    expect(parseRange('4w')).toBe('4w')
    expect(parseRange('all')).toBe('all')
    expect(parseRange('1y')).toBe('12w')
    expect(parseRange(null)).toBe('12w')
  })
})

describe('filterKind', () => {
  it('picks the chart set', () => {
    expect(filterKind('all')).toBe('all')
    expect(filterKind('cat:run')).toBe('run')
    expect(filterKind('type:long')).toBe('run')
    expect(filterKind('cat:strength')).toBe('other')
    expect(filterKind('type:jump_rope')).toBe('other')
  })
})

describe('rangeStart', () => {
  const today = '2026-12-05' // Saturday, week of 2026-11-30
  it('counts whole weeks back from the current one', () => {
    expect(rangeStart('4w', [], today)).toBe('2026-11-09')
    expect(rangeStart('12w', [], today)).toBe('2026-09-14')
  })

  it('starts at the first session for all, or this week when empty', () => {
    expect(rangeStart('all', [s('2026-10-07', 'easy'), s('2026-08-20', 'push')], today)).toBe('2026-08-17')
    expect(rangeStart('all', [], today)).toBe('2026-11-30')
  })
})

describe('weekRows', () => {
  it('flattens per-category values and the goal of each week', () => {
    const rows = weekRows(
      [s('2026-11-24', 'easy', { distance_km: 5 }), s('2026-12-01', 'push'), s('2026-12-02', 'long', { distance_km: 12 })],
      [goal(), goal({ id: 'g2', effective_from: '2026-11-30', runs_per_week: 4 })],
      '2026-11-23',
      '2026-12-05',
    )
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ week: '2026-11-23', runs: 1, km: 5, goalRuns: 3, goalKm: 20, goalSessions: 7 })
    expect(rows[1]).toMatchObject({ week: '2026-11-30', sessions: 2, runs: 1, longestKm: 12, goalRuns: 4 })
    expect(rows[1].load_strength).toBe(250) // 50 min × 5
    expect(rows[1].min_run).toBe(50)
    expect(rows[1].volumeFlag).toBe(true) // 12 km > 5 × 1.15
  })

  it('leaves goal fields empty without a goal', () => {
    const [row] = weekRows([], [], '2026-11-30', '2026-12-05')
    expect(row.goalRuns).toBeUndefined()
    expect(row.sessions).toBe(0)
  })
})

describe('paceRows', () => {
  it('puts each run on its own row under its type', () => {
    expect(paceRows([
      { date: '2026-12-01', type: 'easy', pace: 540 },
      { date: '2026-12-03', type: 'tempo', pace: 470 },
    ])).toEqual([
      { date: '2026-12-01', easy: 540 },
      { date: '2026-12-03', tempo: 470 },
    ])
  })
})
