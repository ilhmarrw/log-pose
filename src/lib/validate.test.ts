import { describe, expect, it } from 'vitest'
import type { GoalDraft, SessionDraft } from './types'
import { validateGoal, validateSession } from './validate'

const run: SessionDraft = {
  date: '2026-12-06', type: 'long', status: 'done',
  distance_km: 18, duration_sec: 9900, rpe: 5, knee_pain: 1, calf_pain: 0,
}
const push: SessionDraft = { date: '2026-12-07', type: 'push', status: 'done', duration_sec: 3000, rpe: 7 }
const rope: SessionDraft = {
  date: '2026-12-07', type: 'jump_rope', status: 'done',
  duration_sec: 2400, rpe: 6, knee_pain: 0, calf_pain: 2, rounds: 5,
}
const goal: GoalDraft = {
  effective_from: '2026-12-01', runs_per_week: 3, km_per_week: 25, run_days: [1, 3, 6],
  sessions_per_week: 10, big_goal_km: 26, big_goal_deadline: '2026-12-31',
  zones: { easy: { min_sec: 510, max_sec: 540 } },
}

describe('validateSession: runs', () => {
  it('accepts a complete run', () => {
    expect(validateSession(run)).toEqual({})
    expect(validateSession({ ...run, avg_hr: 150, cadence: 160, elevation_m: 12.5, notes: 'ok' })).toEqual({})
  })

  it('requires distance, rpe and pain', () => {
    expect(validateSession({ ...run, distance_km: 0 })).toHaveProperty('distance_km', 'err.range')
    expect(validateSession({ ...run, distance_km: undefined })).toHaveProperty('distance_km', 'err.required')
    expect(validateSession({ ...run, rpe: undefined })).toHaveProperty('rpe', 'err.required')
    expect(validateSession({ ...run, knee_pain: 11 })).toHaveProperty('knee_pain', 'err.range')
    expect(validateSession({ ...run, calf_pain: undefined })).toHaveProperty('calf_pain', 'err.required')
  })

  it('enforces integers and finite numbers', () => {
    expect(validateSession({ ...run, rpe: 5.5 })).toHaveProperty('rpe', 'err.integer')
    expect(validateSession({ ...run, duration_sec: Number.NaN })).toHaveProperty('duration_sec')
    expect(validateSession({ ...run, distance_km: Number.POSITIVE_INFINITY })).toHaveProperty('distance_km')
  })

  it('checks optional ranges', () => {
    expect(validateSession({ ...run, avg_hr: 20 })).toHaveProperty('avg_hr', 'err.range')
    expect(validateSession({ ...run, cadence: 300 })).toHaveProperty('cadence', 'err.range')
    expect(validateSession({ ...run, elevation_m: -1 })).toHaveProperty('elevation_m', 'err.range')
  })

  it('rejects bad dates, types and statuses', () => {
    expect(validateSession({ ...run, date: '2026-13-01' })).toHaveProperty('date', 'err.invalid')
    expect(validateSession({ ...run, date: '2026-02-30' })).toHaveProperty('date', 'err.invalid')
    expect(validateSession({ ...run, date: '6/12/2026' })).toHaveProperty('date', 'err.invalid')
    expect(validateSession({ ...run, type: 'swim' } as never)).toHaveProperty('type', 'err.invalid')
    expect(validateSession({ ...run, status: 'maybe' } as never)).toHaveProperty('status', 'err.invalid')
  })
})

describe('validateSession: other categories', () => {
  it('makes pain optional for push and rejects run-only fields', () => {
    expect(validateSession(push)).toEqual({})
    expect(validateSession({ ...push, distance_km: 3 })).toHaveProperty('distance_km', 'err.not_allowed')
    expect(validateSession({ ...push, cadence: 160 })).toHaveProperty('cadence', 'err.not_allowed')
  })

  it('requires pain for jump rope and allows rounds only there', () => {
    expect(validateSession(rope)).toEqual({})
    expect(validateSession({ ...rope, calf_pain: undefined })).toHaveProperty('calf_pain', 'err.required')
    expect(validateSession({ ...rope, rounds: 0 })).toHaveProperty('rounds', 'err.range')
    expect(validateSession({ ...push, rounds: 3 })).toHaveProperty('rounds', 'err.not_allowed')
  })

  it('makes rpe optional for recovery and other', () => {
    expect(validateSession({ date: '2026-12-12', type: 'mobility', status: 'done', duration_sec: 1200 })).toEqual({})
    expect(validateSession({ date: '2026-12-12', type: 'other', status: 'modified', duration_sec: 600 })).toEqual({})
  })

  it('always requires a positive duration when not skipped', () => {
    expect(validateSession({ ...push, duration_sec: undefined })).toHaveProperty('duration_sec', 'err.required')
    expect(validateSession({ ...push, duration_sec: 0 })).toHaveProperty('duration_sec', 'err.range')
  })
})

describe('validateSession: skipped', () => {
  it('accepts only notes', () => {
    expect(validateSession({ date: '2026-12-07', type: 'push', status: 'skipped', notes: 'sakit' })).toEqual({})
    expect(validateSession({ date: '2026-12-07', type: 'long', status: 'skipped' })).toEqual({})
  })

  it('rejects any metric', () => {
    expect(validateSession({ date: '2026-12-07', type: 'push', status: 'skipped', duration_sec: 60 }))
      .toHaveProperty('duration_sec', 'err.not_allowed')
  })

  it('treats null as empty, as Supabase returns it', () => {
    const fromServer = { date: '2026-12-07', type: 'long', status: 'skipped', distance_km: null, rpe: null }
    expect(validateSession(fromServer as never)).toEqual({})
  })
})

describe('validateGoal', () => {
  it('accepts a valid goal, with or without big goal', () => {
    expect(validateGoal(goal)).toEqual({})
    expect(validateGoal({ ...goal, big_goal_km: undefined, big_goal_deadline: undefined, zones: {} })).toEqual({})
  })

  it('rejects bad zones, days and ranges', () => {
    expect(validateGoal({ ...goal, zones: { easy: { min_sec: 540, max_sec: 510 } } })).toHaveProperty('zones')
    expect(validateGoal({ ...goal, run_days: [1, 1] })).toHaveProperty('run_days')
    expect(validateGoal({ ...goal, run_days: [7] })).toHaveProperty('run_days')
    expect(validateGoal({ ...goal, runs_per_week: 8 })).toHaveProperty('runs_per_week', 'err.range')
    expect(validateGoal({ ...goal, sessions_per_week: 22 })).toHaveProperty('sessions_per_week', 'err.range')
    expect(validateGoal({ ...goal, km_per_week: -1 })).toHaveProperty('km_per_week', 'err.range')
    expect(validateGoal({ ...goal, effective_from: 'x' })).toHaveProperty('effective_from', 'err.invalid')
    expect(validateGoal({ ...goal, big_goal_deadline: '2026-02-30' })).toHaveProperty('big_goal_deadline', 'err.invalid')
  })
})
