import { formatPace, parseDuration } from '../lib/pace'
import { TYPES, type Goal, type GoalDraft, type ISODate, type RunType } from '../lib/types'
import type { Errors } from '../lib/validate'
import { parseNumber } from './logForm'

export interface GoalFormState {
  effective_from: ISODate
  runs_per_week: string
  km_per_week: string
  run_days: number[]
  sessions_per_week: string
  big_goal_km: string
  big_goal_deadline: string
  zones: Record<RunType, { min: string; max: string }>
}

const noZones = () =>
  Object.fromEntries(TYPES.run.map((r) => [r, { min: '', max: '' }])) as GoalFormState['zones']

export const emptyGoalForm = (effectiveFrom: ISODate): GoalFormState => ({
  effective_from: effectiveFrom, runs_per_week: '', km_per_week: '', run_days: [], sessions_per_week: '',
  big_goal_km: '', big_goal_deadline: '', zones: noZones(),
})

const text = (v: number | undefined) => (v === undefined ? '' : String(v))

/** Prefill from an existing goal; the effective date is the caller's, so saving starts a new version by default. */
export function fromGoal(g: Goal, effectiveFrom: ISODate): GoalFormState {
  const zones = noZones()
  for (const r of TYPES.run) {
    const z = g.zones[r]
    if (z) zones[r] = { min: formatPace(z.min_sec), max: formatPace(z.max_sec) }
  }
  return {
    effective_from: effectiveFrom,
    runs_per_week: text(g.runs_per_week),
    km_per_week: text(g.km_per_week),
    run_days: [...g.run_days],
    sessions_per_week: text(g.sessions_per_week),
    big_goal_km: text(g.big_goal_km),
    big_goal_deadline: g.big_goal_deadline ?? '',
    zones,
  }
}

/** Form → draft. Parsing errors only; range rules stay in validateGoal. */
export function toGoalDraft(f: GoalFormState): { draft?: GoalDraft; errors: Errors } {
  const errors: Errors = {}
  const draft = { effective_from: f.effective_from, run_days: [...f.run_days].sort((a, b) => a - b), zones: {} } as GoalDraft
  const numeric = ['runs_per_week', 'km_per_week', 'sessions_per_week', 'big_goal_km'] as const
  for (const field of numeric) {
    const v = parseNumber(f[field])
    if (v === 'invalid') errors[field] = 'err.invalid'
    else if (v !== undefined) draft[field] = v
  }
  if (f.big_goal_deadline) draft.big_goal_deadline = f.big_goal_deadline

  for (const r of TYPES.run) {
    const { min, max } = f.zones[r]
    if (!min.trim() && !max.trim()) continue
    const key = `zone_${r}`
    if (!min.trim() || !max.trim()) { errors[key] = 'err.required'; continue }
    const lo = parseDuration(min)
    const hi = parseDuration(max)
    if (lo === null || hi === null) errors[key] = 'err.invalid'
    else if (lo >= hi) errors[key] = 'err.range'
    else draft.zones[r] = { min_sec: lo, max_sec: hi }
  }

  return Object.keys(errors).length > 0 ? { errors } : { draft, errors }
}
