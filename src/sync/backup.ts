import { db } from '../db/db'
import { notifyLocalWrite } from '../db/repo'
import type { GoalDraft, SessionDraft } from '../lib/types'
import { validateGoal, validateSession, type Errors } from '../lib/validate'
import { mergeRow } from './merge'
import { normalizeRow } from './sync'

export class ImportError extends Error {}

const APP = 'log-pose'
const VERSION = 1

function withoutDirty<T extends { dirty: 0 | 1 }>(rows: T[]) {
  return rows.map(({ dirty: _dirty, ...rest }) => rest)
}

export async function exportJson(): Promise<string> {
  const [sessions, goals] = await Promise.all([db.sessions.toArray(), db.goals.toArray()])
  const file = {
    app: APP,
    version: VERSION,
    exported_at: new Date().toISOString(),
    sessions: withoutDirty(sessions),
    goals: withoutDirty(goals),
  }
  return JSON.stringify(file, null, 2)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isTimestamp = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))

type Row = Record<string, unknown> & { id: string; updated_at: string }

/** Throws ImportError naming the row and field; returns the row in local shape, marked dirty. */
function checkRow(raw: unknown, where: string, validate: (r: never) => Errors): Row {
  if (typeof raw !== 'object' || raw === null) throw new ImportError(`${where}: not an object`)
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !UUID.test(r.id)) throw new ImportError(`${where}.id: invalid`)
  for (const f of ['created_at', 'updated_at']) {
    if (!isTimestamp(r[f])) throw new ImportError(`${where}.${f}: invalid`)
  }
  if (r.deleted_at != null && !isTimestamp(r.deleted_at)) throw new ImportError(`${where}.deleted_at: invalid`)

  const [field, error] = Object.entries(validate(r as never))[0] ?? []
  if (field) throw new ImportError(`${where}.${field}: ${error}`)

  const row: Record<string, unknown> = normalizeRow(r)
  delete row.synced_at
  row.dirty = 1
  return row as Row
}

function rowsOf(file: Record<string, unknown>, key: 'sessions' | 'goals', validate: (r: never) => Errors): Row[] {
  const list = file[key]
  if (!Array.isArray(list)) throw new ImportError(`${key}: missing`)
  return list.map((raw, i) => checkRow(raw, `${key}[${i}]`, validate))
}

/** All-or-nothing: any bad row rejects the whole file before anything is written. */
export async function importJson(text: string): Promise<{ imported: number; skipped: number }> {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new ImportError('not a JSON file')
  }
  if (typeof file !== 'object' || file === null) throw new ImportError('not a Log Pose backup')
  const f = file as Record<string, unknown>
  if (f.app !== APP || f.version !== VERSION) throw new ImportError('not a Log Pose v1 backup')

  const sessions = rowsOf(f, 'sessions', (r: SessionDraft) => validateSession(r))
  const goals = rowsOf(f, 'goals', (r: GoalDraft) => validateGoal(r))

  const result = { imported: 0, skipped: 0 }
  await db.transaction('rw', db.sessions, db.goals, async () => {
    for (const [table, rows] of [[db.sessions, sessions], [db.goals, goals]] as const) {
      for (const row of rows) {
        if (mergeRow(await table.get(row.id), row) === 'take-remote') {
          await table.put(row as never)
          result.imported += 1
        } else {
          result.skipped += 1
        }
      }
    }
  })
  notifyLocalWrite()
  return result
}
