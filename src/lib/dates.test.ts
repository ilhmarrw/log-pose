import { describe, expect, it } from 'vitest'
import { addDays, dayIndex, localDate, weekStart } from './dates'

describe('localDate', () => {
  it('uses the WIB date, not UTC', () => {
    expect(localDate(new Date('2026-12-05T22:30:00Z'))).toBe('2026-12-06') // 05:30 WIB
    expect(localDate(new Date('2026-12-05T16:59:00Z'))).toBe('2026-12-05') // 23:59 WIB
  })

  it('accepts another timezone', () => {
    expect(localDate(new Date('2026-12-05T22:30:00Z'), 'UTC')).toBe('2026-12-05')
  })
})

describe('weeks', () => {
  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-06')).toBe('2026-11-30') // Sunday
    expect(weekStart('2026-11-30')).toBe('2026-11-30') // Monday
    expect(weekStart('2027-01-01')).toBe('2026-12-28') // across years
  })

  it('indexes days Mon=0 … Sun=6', () => {
    expect(dayIndex('2026-11-30')).toBe(0)
    expect(dayIndex('2026-12-06')).toBe(6)
  })

  it('adds days across month and year', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})
