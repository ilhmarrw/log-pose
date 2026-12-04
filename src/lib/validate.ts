import {
  TYPES,
  isRun,
  needsPain,
  needsRpe,
  type GoalDraft,
  type SessionDraft,
  type SessionType,
} from './types'

/** Field name → i18n key of the error. Empty object means valid. */
export type Errors = Partial<Record<string, string>>

interface NumRule {
  allowed?: boolean
  required?: boolean
  int?: boolean
  gt?: number
  min?: number
  max?: number
}

// Supabase returns empty columns as null, the app uses undefined: both mean "empty".
const isEmpty = (v: unknown) => v === undefined || v === null

function checkNum(v: unknown, r: NumRule): string | undefined {
  if (isEmpty(v)) return r.required ? 'err.required' : undefined
  if (r.allowed === false) return 'err.not_allowed'
  if (typeof v !== 'number' || !Number.isFinite(v)) return 'err.invalid'
  if (r.int && !Number.isInteger(v)) return 'err.integer'
  if (r.gt !== undefined && v <= r.gt) return 'err.range'
  if (r.min !== undefined && v < r.min) return 'err.range'
  if (r.max !== undefined && v > r.max) return 'err.range'
  return undefined
}

function collect(rules: Record<string, [unknown, NumRule]>): Errors {
  const errors: Errors = {}
  for (const [field, [value, rule]] of Object.entries(rules)) {
    const err = checkNum(value, rule)
    if (err) errors[field] = err
  }
  return errors
}

/** Real calendar date in YYYY-MM-DD (rejects 2026-02-30). */
export function isISODate(d: unknown): d is string {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const ms = Date.parse(`${d}T00:00:00Z`)
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === d
}

const ALL_TYPES: ReadonlySet<string> = new Set(Object.values(TYPES).flat())
const STATUSES: ReadonlySet<string> = new Set(['done', 'modified', 'skipped'])

const METRICS = [
  'duration_sec', 'rpe', 'knee_pain', 'calf_pain', 'avg_hr',
  'distance_km', 'cadence', 'elevation_m', 'rounds',
] as const

export function validateSession(d: SessionDraft): Errors {
  const errors: Errors = {}
  if (!isISODate(d.date)) errors.date = 'err.invalid'
  if (!ALL_TYPES.has(d.type)) errors.type = 'err.invalid'
  if (!STATUSES.has(d.status)) errors.status = 'err.invalid'
  // Field rules depend on type and status, so stop when either is unknown.
  if (errors.type || errors.status) return errors

  if (d.status === 'skipped') {
    for (const f of METRICS) if (!isEmpty(d[f])) errors[f] = 'err.not_allowed'
    return errors
  }

  const t: SessionType = d.type
  const run = isRun(t)
  return {
    ...errors,
    ...collect({
      duration_sec: [d.duration_sec, { required: true, int: true, gt: 0 }],
      rpe: [d.rpe, { required: needsRpe(t), int: true, min: 1, max: 10 }],
      knee_pain: [d.knee_pain, { required: needsPain(t), int: true, min: 0, max: 10 }],
      calf_pain: [d.calf_pain, { required: needsPain(t), int: true, min: 0, max: 10 }],
      avg_hr: [d.avg_hr, { int: true, min: 30, max: 230 }],
      distance_km: [d.distance_km, { allowed: run, required: run, gt: 0, max: 100 }],
      cadence: [d.cadence, { allowed: run, int: true, min: 50, max: 250 }],
      elevation_m: [d.elevation_m, { allowed: run, min: 0 }],
      rounds: [d.rounds, { allowed: t === 'jump_rope', int: true, min: 1 }],
    }),
  }
}

export function validateGoal(g: GoalDraft): Errors {
  const errors: Errors = collect({
    runs_per_week: [g.runs_per_week, { required: true, int: true, min: 0, max: 7 }],
    sessions_per_week: [g.sessions_per_week, { required: true, int: true, min: 0, max: 21 }],
    km_per_week: [g.km_per_week, { required: true, min: 0 }],
    big_goal_km: [g.big_goal_km, { gt: 0 }],
  })
  if (!isISODate(g.effective_from)) errors.effective_from = 'err.invalid'
  if (!isEmpty(g.big_goal_deadline) && !isISODate(g.big_goal_deadline)) errors.big_goal_deadline = 'err.invalid'

  const days = g.run_days
  const daysOk =
    Array.isArray(days) &&
    days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
    new Set(days).size === days.length
  if (!daysOk) errors.run_days = 'err.invalid'

  const runTypes: ReadonlySet<string> = new Set(TYPES.run)
  const zonesOk =
    typeof g.zones === 'object' &&
    g.zones !== null &&
    Object.entries(g.zones).every(
      ([type, z]) =>
        runTypes.has(type) &&
        Number.isInteger(z?.min_sec) &&
        Number.isInteger(z?.max_sec) &&
        z.min_sec > 0 &&
        z.min_sec < z.max_sec,
    )
  if (!zonesOk) errors.zones = 'err.invalid'

  return errors
}
