import { isRun, type Session } from './types'

const DURATION = /^(\d+):([0-5]\d)(?::([0-5]\d))?$/

/** Accepts `m:ss`, `mm:ss` or `h:mm:ss`; returns seconds, or null when the text is not a duration. */
export function parseDuration(s: string): number | null {
  const m = DURATION.exec(s.trim())
  if (!m) return null
  const [, a, b, c] = m
  return c === undefined ? Number(a) * 60 + Number(b) : Number(a) * 3600 + Number(b) * 60 + Number(c)
}

const pad = (n: number) => String(n).padStart(2, '0')

export function formatDuration(sec: number): string {
  const total = Math.round(sec)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export function paceSecPerKm(durationSec: number, distanceKm: number): number | null {
  return distanceKm > 0 ? durationSec / distanceKm : null
}

export function formatPace(secPerKm: number): string {
  const total = Math.round(secPerKm)
  return `${Math.floor(total / 60)}:${pad(total % 60)}`
}

const fmtKm = (km: number) => (Number.isInteger(km) ? String(km) : km.toFixed(1))

export function sessionFacts(s: Session): string[] {
  const pace = isRun(s.type) && s.duration_sec && s.distance_km ? paceSecPerKm(s.duration_sec, s.distance_km) : null
  return [
    s.duration_sec !== undefined && formatDuration(s.duration_sec),
    s.distance_km !== undefined && `${fmtKm(s.distance_km)} km`,
    pace !== null && `${formatPace(pace)}/km`,
    s.rpe !== undefined && `RPE ${s.rpe}`,
    s.knee_pain !== undefined && `K ${s.knee_pain}`,
    s.calf_pain !== undefined && `C ${s.calf_pain}`,
  ].filter((f): f is string => typeof f === 'string')
}
