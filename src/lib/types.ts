export type ISODate = string

export type Category = 'run' | 'strength' | 'cardio' | 'recovery' | 'other'

export const TYPES = {
  run: ['easy', 'tempo', 'interval', 'long', 'recovery_run'],
  strength: ['push', 'pull', 'legs', 'stability'],
  cardio: ['jump_rope', 'other_cardio'],
  recovery: ['mobility', 'walk', 'stretching'],
  other: ['other'],
} as const satisfies Record<Category, readonly string[]>

export type RunType = (typeof TYPES)['run'][number]
export type SessionType = (typeof TYPES)[Category][number]
export type Status = 'done' | 'modified' | 'skipped'

const CATEGORY_OF = Object.fromEntries(
  (Object.entries(TYPES) as [Category, readonly SessionType[]][]).flatMap(([cat, types]) =>
    types.map((t) => [t, cat]),
  ),
) as Record<SessionType, Category>

// Types that load knees and calves the same way running does, so pain must be logged.
const LOWER_BODY: ReadonlySet<SessionType> = new Set<SessionType>([
  ...TYPES.run,
  'jump_rope',
  'legs',
  'stability',
])

export const categoryOf = (t: SessionType): Category => CATEGORY_OF[t]
export const isRun = (t: SessionType): t is RunType => CATEGORY_OF[t] === 'run'
export const needsPain = (t: SessionType): boolean => LOWER_BODY.has(t)
export const needsRpe = (t: SessionType): boolean =>
  CATEGORY_OF[t] !== 'recovery' && CATEGORY_OF[t] !== 'other'

export interface Session {
  id: string
  date: ISODate
  type: SessionType
  status: Status
  duration_sec?: number
  rpe?: number
  knee_pain?: number
  calf_pain?: number
  avg_hr?: number
  distance_km?: number
  cadence?: number
  elevation_m?: number
  rounds?: number
  notes?: string
  created_at: string
  updated_at: string
  deleted_at: string | null
  synced_at?: string
  dirty: 0 | 1
}

export interface Goal {
  id: string
  effective_from: ISODate
  runs_per_week: number
  km_per_week: number
  run_days: number[]
  sessions_per_week: number
  big_goal_km?: number
  big_goal_deadline?: ISODate
  zones: Partial<Record<RunType, { min_sec: number; max_sec: number }>>
  created_at: string
  updated_at: string
  deleted_at: string | null
  synced_at?: string
  dirty: 0 | 1
}

type LocalMeta = 'id' | 'created_at' | 'updated_at' | 'deleted_at' | 'synced_at' | 'dirty'
export type SessionDraft = Omit<Session, LocalMeta>
export type GoalDraft = Omit<Goal, LocalMeta>
