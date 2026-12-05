import type { Goal, GoalDraft, Session, SessionDraft } from '../lib/types'
import { validateGoal, validateSession, type Errors } from '../lib/validate'
import { db } from './db'

export class ValidationError extends Error {
  readonly errors: Errors
  constructor(errors: Errors) {
    super('validation failed')
    this.errors = errors
  }
}

const listeners = new Set<() => void>()

export function onLocalWrite(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export const notifyLocalWrite = () => listeners.forEach((cb) => cb())

// The server drops any update whose updated_at is not newer than the stored one,
// so two saves in the same millisecond must still get increasing stamps.
function nextStamp(prev?: string): string {
  const prevMs = prev ? Date.parse(prev) : 0
  return new Date(Math.max(Date.now(), prevMs + 1)).toISOString()
}

type RowMeta = Pick<Session, 'id' | 'created_at' | 'updated_at' | 'deleted_at' | 'synced_at' | 'dirty'>

/** Bookkeeping fields for a new row, or for an edit of `prev`. */
function meta(prev: RowMeta | undefined, id: string | undefined): RowMeta {
  if (id && !prev) throw new Error(`not found: ${id}`)
  const stamp = nextStamp(prev?.updated_at)
  return {
    id: id ?? crypto.randomUUID(),
    created_at: prev?.created_at ?? stamp,
    updated_at: stamp,
    deleted_at: prev?.deleted_at ?? null,
    synced_at: prev?.synced_at,
    dirty: 1,
  }
}

function assertValid(errors: Errors) {
  if (Object.keys(errors).length > 0) throw new ValidationError(errors)
}

export async function saveSession(draft: SessionDraft, id?: string): Promise<Session> {
  assertValid(validateSession(draft))
  const row = await db.transaction('rw', db.sessions, async () => {
    const next: Session = { ...draft, ...meta(id ? await db.sessions.get(id) : undefined, id) }
    await db.sessions.put(next)
    return next
  })
  notifyLocalWrite()
  return row
}

export async function saveGoal(draft: GoalDraft, id?: string): Promise<Goal> {
  assertValid(validateGoal(draft))
  const row = await db.transaction('rw', db.goals, async () => {
    const next: Goal = { ...draft, ...meta(id ? await db.goals.get(id) : undefined, id) }
    await db.goals.put(next)
    return next
  })
  notifyLocalWrite()
  return row
}

export async function deleteSession(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const prev = await db.sessions.get(id)
    if (!prev) throw new Error(`not found: ${id}`)
    const stamp = nextStamp(prev.updated_at)
    await db.sessions.update(id, { deleted_at: stamp, updated_at: stamp, dirty: 1 })
  })
  notifyLocalWrite()
}

export async function pendingCount(): Promise<number> {
  const [s, g] = await Promise.all([
    db.sessions.where('dirty').equals(1).count(),
    db.goals.where('dirty').equals(1).count(),
  ])
  return s + g
}

export async function clearLocal(): Promise<void> {
  await db.transaction('rw', db.sessions, db.goals, db.meta, async () => {
    await Promise.all([db.sessions.clear(), db.goals.clear(), db.meta.clear()])
  })
}
