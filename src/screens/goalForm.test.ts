import { describe, expect, it } from 'vitest'
import type { Goal } from '../lib/types'
import { emptyGoalForm, fromGoal, toGoalDraft } from './goalForm'

const goal: Goal = {
  id: 'g', effective_from: '2026-11-02', runs_per_week: 3, km_per_week: 20.5, run_days: [1, 3, 6],
  sessions_per_week: 7, big_goal_km: 26, big_goal_deadline: '2027-06-01',
  zones: { easy: { min_sec: 510, max_sec: 570 } },
  created_at: 'c', updated_at: 'u', deleted_at: null, dirty: 0,
}

describe('goal form', () => {
  it('round-trips a goal under a new effective date', () => {
    const form = fromGoal(goal, '2026-12-05')
    expect(form).toMatchObject({ effective_from: '2026-12-05', km_per_week: '20.5', zones: { easy: { min: '8:30', max: '9:30' } } })
    expect(toGoalDraft(form)).toEqual({
      errors: {},
      draft: {
        effective_from: '2026-12-05', runs_per_week: 3, km_per_week: 20.5, run_days: [1, 3, 6], sessions_per_week: 7,
        big_goal_km: 26, big_goal_deadline: '2027-06-01', zones: { easy: { min_sec: 510, max_sec: 570 } },
      },
    })
  })

  it('leaves optional fields out and accepts a decimal comma', () => {
    const form = { ...emptyGoalForm('2026-12-05'), runs_per_week: '3', km_per_week: '12,5', sessions_per_week: '5' }
    const { draft, errors } = toGoalDraft(form)
    expect(errors).toEqual({})
    expect(draft).toEqual({
      effective_from: '2026-12-05', runs_per_week: 3, km_per_week: 12.5, run_days: [], sessions_per_week: 5, zones: {},
    })
  })

  it('reports bad numbers, half-filled zones and bad pace text', () => {
    const form = emptyGoalForm('2026-12-05')
    form.runs_per_week = 'x'
    form.zones.easy = { min: '8:30', max: '' }
    form.zones.tempo = { min: '7', max: '7:30' }
    form.zones.long = { min: '9:00', max: '8:30' }
    const { draft, errors } = toGoalDraft(form)
    expect(draft).toBeUndefined()
    expect(errors).toMatchObject({
      runs_per_week: 'err.invalid', zone_easy: 'err.required', zone_tempo: 'err.invalid', zone_long: 'err.range',
    })
  })
})
