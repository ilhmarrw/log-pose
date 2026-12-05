import { formatDuration, parseDuration } from '../lib/pace'
import { TYPES, isRun, type ISODate, type Session, type SessionDraft, type SessionType, type Status } from '../lib/types'
import type { Errors } from '../lib/validate'

/** What the form edits: text fields stay strings until save; scale fields are already numbers. */
export interface FormState {
  date: ISODate
  type: SessionType | ''
  status: Status
  duration: string
  rpe?: number
  knee_pain?: number
  calf_pain?: number
  avg_hr: string
  distance_km: string
  cadence: string
  elevation_m: string
  rounds: string
  notes: string
}

const ALL_TYPES: ReadonlySet<string> = new Set(Object.values(TYPES).flat())

export function emptyForm(date: ISODate, type?: string | null): FormState {
  return {
    date,
    type: type && ALL_TYPES.has(type) ? (type as SessionType) : '',
    status: 'done',
    duration: '',
    avg_hr: '',
    distance_km: '',
    cadence: '',
    elevation_m: '',
    rounds: '',
    notes: '',
  }
}

const text = (v: number | undefined) => (v === undefined ? '' : String(v))

export function fromSession(s: Session): FormState {
  return {
    date: s.date,
    type: s.type,
    status: s.status,
    duration: s.duration_sec === undefined ? '' : formatDuration(s.duration_sec),
    rpe: s.rpe,
    knee_pain: s.knee_pain,
    calf_pain: s.calf_pain,
    avg_hr: text(s.avg_hr),
    distance_km: text(s.distance_km),
    cadence: text(s.cadence),
    elevation_m: text(s.elevation_m),
    rounds: text(s.rounds),
    notes: s.notes ?? '',
  }
}

const NUMBER = /^-?\d+(\.\d+)?$/

/** '' → undefined; Indonesian keyboards type a comma for decimals. */
export function parseNumber(raw: string): number | undefined | 'invalid' {
  const v = raw.trim().replace(',', '.')
  if (v === '') return undefined
  return NUMBER.test(v) ? Number(v) : 'invalid'
}

/**
 * Form → draft. Only fields that apply to the chosen type and status are kept, so a value typed
 * before switching type never reaches validation as "not allowed". Range rules stay in validateSession.
 */
export function toDraft(f: FormState): { draft?: SessionDraft; errors: Errors } {
  if (f.type === '') return { errors: { type: 'err.required' } }

  const draft: SessionDraft = { date: f.date, type: f.type, status: f.status }
  const notes = f.notes.trim()
  if (notes) draft.notes = notes
  if (f.status === 'skipped') return { draft, errors: {} }

  const errors: Errors = {}
  if (f.duration.trim()) {
    const sec = parseDuration(f.duration)
    if (sec === null) errors.duration_sec = 'err.invalid'
    else draft.duration_sec = sec
  }
  if (f.rpe !== undefined) draft.rpe = f.rpe
  if (f.knee_pain !== undefined) draft.knee_pain = f.knee_pain
  if (f.calf_pain !== undefined) draft.calf_pain = f.calf_pain

  const numeric: (keyof FormState & keyof SessionDraft)[] = ['avg_hr']
  if (isRun(f.type)) numeric.push('distance_km', 'cadence', 'elevation_m')
  if (f.type === 'jump_rope') numeric.push('rounds')
  for (const field of numeric) {
    const v = parseNumber(f[field] as string)
    if (v === 'invalid') errors[field] = 'err.invalid'
    else if (v !== undefined) (draft as unknown as Record<string, number>)[field] = v
  }

  return Object.keys(errors).length > 0 ? { errors } : { draft, errors }
}
