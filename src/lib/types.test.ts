import { describe, expect, it } from 'vitest'
import { TYPES, categoryOf, isRun, needsPain, needsRpe } from './types'

describe('types', () => {
  it('maps each type to its category', () => {
    expect(categoryOf('jump_rope')).toBe('cardio')
    expect(categoryOf('long')).toBe('run')
    expect(categoryOf('push')).toBe('strength')
    expect(categoryOf('mobility')).toBe('recovery')
    expect(categoryOf('other')).toBe('other')
  })

  it('has 15 unique types', () => {
    const all = Object.values(TYPES).flat()
    expect(all).toHaveLength(15)
    expect(new Set(all).size).toBe(15)
  })

  it('knows run types', () => {
    expect(isRun('recovery_run')).toBe(true)
    expect(isRun('jump_rope')).toBe(false)
  })

  it('requires pain for lower-body load types only', () => {
    expect(needsPain('easy')).toBe(true)
    expect(needsPain('jump_rope')).toBe(true)
    expect(needsPain('legs')).toBe(true)
    expect(needsPain('stability')).toBe(true)
    expect(needsPain('push')).toBe(false)
    expect(needsPain('walk')).toBe(false)
  })

  it('requires rpe except recovery and other', () => {
    expect(needsRpe('pull')).toBe(true)
    expect(needsRpe('tempo')).toBe(true)
    expect(needsRpe('mobility')).toBe(false)
    expect(needsRpe('other')).toBe(false)
  })
})
