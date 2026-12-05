import { describe, expect, it } from 'vitest'
import type { Session } from '../lib/types'
import { emptyForm, fromSession, toDraft, type FormState } from './logForm'

const runForm: FormState = {
  ...emptyForm('2026-12-06'),
  type: 'long',
  duration: '2:45:00',
  distance_km: '18,2',
  rpe: 5,
  knee_pain: 1,
  calf_pain: 0,
  avg_hr: '148',
  cadence: '162',
  elevation_m: '35.5',
  notes: '  enak  ',
}

describe('emptyForm', () => {
  it('starts as done on the given date, with an optional valid type', () => {
    expect(emptyForm('2026-12-06')).toMatchObject({ date: '2026-12-06', type: '', status: 'done', duration: '' })
    expect(emptyForm('2026-12-06', 'jump_rope').type).toBe('jump_rope')
    expect(emptyForm('2026-12-06', 'swim').type).toBe('')
  })
})

describe('toDraft', () => {
  it('converts a run, accepting a comma as decimal separator', () => {
    const { draft, errors } = toDraft(runForm)
    expect(errors).toEqual({})
    expect(draft).toEqual({
      date: '2026-12-06', type: 'long', status: 'done', notes: 'enak',
      duration_sec: 9900, distance_km: 18.2, rpe: 5, knee_pain: 1, calf_pain: 0,
      avg_hr: 148, cadence: 162, elevation_m: 35.5,
    })
  })

  it('drops run-only fields after switching to a strength type', () => {
    const { draft } = toDraft({ ...runForm, type: 'push' })
    expect(draft).not.toHaveProperty('distance_km')
    expect(draft).not.toHaveProperty('cadence')
    expect(draft).not.toHaveProperty('elevation_m')
    expect(draft).toMatchObject({ type: 'push', duration_sec: 9900, rpe: 5, avg_hr: 148 })
  })

  it('keeps rounds only for jump rope', () => {
    expect(toDraft({ ...runForm, type: 'jump_rope', rounds: '5' }).draft).toMatchObject({ rounds: 5 })
    expect(toDraft({ ...runForm, type: 'push', rounds: '5' }).draft).not.toHaveProperty('rounds')
  })

  it('keeps only notes when skipped', () => {
    const { draft, errors } = toDraft({ ...runForm, status: 'skipped', duration: 'garbage' })
    expect(errors).toEqual({})
    expect(draft).toEqual({ date: '2026-12-06', type: 'long', status: 'skipped', notes: 'enak' })
  })

  it('leaves empty fields out so validation can report them', () => {
    const { draft, errors } = toDraft({ ...emptyForm('2026-12-06'), type: 'push', notes: '   ' })
    expect(errors).toEqual({})
    expect(draft).toEqual({ date: '2026-12-06', type: 'push', status: 'done' })
  })

  it('reports text that is not a number or a duration', () => {
    const { errors } = toDraft({ ...runForm, duration: '5:75', distance_km: 'lima', avg_hr: '1e' })
    expect(errors).toEqual({ duration_sec: 'err.invalid', distance_km: 'err.invalid', avg_hr: 'err.invalid' })
  })

  it('requires a type', () => {
    expect(toDraft(emptyForm('2026-12-06')).errors).toEqual({ type: 'err.required' })
  })
})

describe('fromSession', () => {
  it('round-trips a saved session', () => {
    const { draft } = toDraft(runForm)
    const saved: Session = {
      ...draft!, id: 'x', created_at: 'c', updated_at: 'u', deleted_at: null, dirty: 0,
    }
    const form = fromSession(saved)
    expect(form.duration).toBe('2:45:00')
    expect(form.distance_km).toBe('18.2')
    expect(toDraft(form).draft).toEqual(draft)
  })

  it('fills missing values with empty strings', () => {
    const s: Session = { id: 'x', date: '2026-12-07', type: 'push', status: 'skipped', created_at: 'c', updated_at: 'u', deleted_at: null, dirty: 0 }
    expect(fromSession(s)).toMatchObject({ duration: '', avg_hr: '', notes: '', rpe: undefined })
  })
})
