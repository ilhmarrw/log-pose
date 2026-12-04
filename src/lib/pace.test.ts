import { describe, expect, it } from 'vitest'
import { formatDuration, formatPace, paceSecPerKm, parseDuration } from './pace'

describe('parseDuration', () => {
  it('parses mm:ss and h:mm:ss', () => {
    expect(parseDuration('45:00')).toBe(2700)
    expect(parseDuration('5:30')).toBe(330)
    expect(parseDuration('1:05:30')).toBe(3930)
    expect(parseDuration(' 45:00 ')).toBe(2700)
    expect(parseDuration('0:00')).toBe(0)
  })

  it('rejects invalid input', () => {
    expect(parseDuration('5:75')).toBeNull()
    expect(parseDuration('1:60:00')).toBeNull()
    expect(parseDuration('45')).toBeNull()
    expect(parseDuration('5:5')).toBeNull()
    expect(parseDuration('1:2:3:4')).toBeNull()
    expect(parseDuration('-5:00')).toBeNull()
    expect(parseDuration('abc')).toBeNull()
    expect(parseDuration('')).toBeNull()
  })
})

describe('formatDuration', () => {
  it('formats m:ss under an hour and h:mm:ss above', () => {
    expect(formatDuration(2700)).toBe('45:00')
    expect(formatDuration(300)).toBe('5:00')
    expect(formatDuration(3930)).toBe('1:05:30')
    expect(formatDuration(3600)).toBe('1:00:00')
  })

  it('round-trips with parseDuration', () => {
    expect(parseDuration(formatDuration(9900))).toBe(9900)
  })
})

describe('pace', () => {
  it('computes seconds per km', () => {
    expect(paceSecPerKm(2700, 5)).toBe(540)
    expect(paceSecPerKm(2700, 0)).toBeNull()
    expect(paceSecPerKm(2700, -1)).toBeNull()
  })

  it('formats pace as m:ss with rounding', () => {
    expect(formatPace(540)).toBe('9:00')
    expect(formatPace(465.4)).toBe('7:45')
    expect(formatPace(539.7)).toBe('9:00')
  })
})
