import Dexie, { type EntityTable } from 'dexie'
import type { Goal, Session } from '../lib/types'

export interface Meta {
  key: string
  value: string
}

export type LogPoseDb = Dexie & {
  sessions: EntityTable<Session, 'id'>
  goals: EntityTable<Goal, 'id'>
  meta: EntityTable<Meta, 'key'>
}

export function createDb(name = 'log-pose'): LogPoseDb {
  const d = new Dexie(name) as LogPoseDb
  d.version(1).stores({
    sessions: 'id, date, updated_at, dirty',
    goals: 'id, effective_from, dirty',
    meta: 'key',
  })
  return d
}

export const db = createDb()
