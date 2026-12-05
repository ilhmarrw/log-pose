import { db, type LogPoseDb } from '../db/db'
import { mergeRow } from './merge'

export type Table = 'sessions' | 'goals'

export interface Remote {
  push(table: Table, rows: object[]): Promise<void>
  pull(table: Table, since: string | null): Promise<Record<string, unknown>[]>
}

export interface SyncResult {
  pushed: number
  pulled: number
}

const TABLES: Table[] = ['goals', 'sessions']
const BATCH = 500
// A Postgres transaction that commits late can carry a synced_at older than rows already pulled.
// Re-reading a short window catches it; re-pulled rows are no-ops in mergeRow.
const OVERLAP_MS = 10_000

type LocalRow = { id: string; updated_at: string; dirty: 0 | 1 }

function toServer(row: LocalRow): object {
  const out: Record<string, unknown> = { ...row }
  delete out.dirty
  return out
}

const TIMESTAMPS = ['created_at', 'updated_at', 'deleted_at']

/** Server or backup row → local shape: null columns dropped (except deleted_at), user_id dropped, timestamps in JS format. */
export function normalizeRow(raw: Record<string, unknown>): LocalRow & { synced_at: string } {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'user_id') continue
    if (v === null) {
      if (k === 'deleted_at') out[k] = null
      continue
    }
    out[k] = TIMESTAMPS.includes(k) ? new Date(v as string).toISOString() : v
  }
  return { ...(out as LocalRow & { synced_at: string }), dirty: 0 }
}

async function pushTable(remote: Remote, d: LogPoseDb, name: Table): Promise<number> {
  const table = d.table<LocalRow, string>(name)
  const dirty = await table.where('dirty').equals(1).toArray()
  for (let i = 0; i < dirty.length; i += BATCH) {
    const batch = dirty.slice(i, i + BATCH)
    await remote.push(name, batch.map(toServer))
    await d.transaction('rw', table, async () => {
      for (const row of batch) {
        // Edited again while the push was in flight: leave dirty so the newer version goes next time.
        const current = await table.get(row.id)
        if (current?.updated_at === row.updated_at) await table.update(row.id, { dirty: 0 })
      }
    })
  }
  return dirty.length
}

async function pullTable(remote: Remote, d: LogPoseDb, name: Table): Promise<number> {
  const table = d.table<LocalRow, string>(name)
  const key = `cursor:${name}`
  const cursor = (await d.meta.get(key))?.value ?? null
  const since = cursor ? new Date(Date.parse(cursor) - OVERLAP_MS).toISOString() : null
  const rows = await remote.pull(name, since)
  if (rows.length === 0) return 0

  await d.transaction('rw', table, d.meta, async () => {
    let max = cursor
    for (const raw of rows) {
      const row = normalizeRow(raw)
      if (mergeRow(await table.get(row.id), row) === 'take-remote') await table.put(row)
      if (!max || Date.parse(row.synced_at) > Date.parse(max)) max = row.synced_at
    }
    if (max) await d.meta.put({ key, value: max })
  })
  return rows.length
}

async function runSync(remote: Remote, d: LogPoseDb): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0 }
  for (const name of TABLES) {
    result.pushed += await pushTable(remote, d, name)
    result.pulled += await pullTable(remote, d, name)
  }
  await d.meta.put({ key: 'lastSync', value: new Date().toISOString() })
  return result
}

const inflight = new WeakMap<LogPoseDb, Promise<SyncResult>>()

/** Push dirty rows, then pull newer ones. Concurrent calls share the running sync. */
export function sync(remote: Remote, d: LogPoseDb = db): Promise<SyncResult> {
  const running = inflight.get(d)
  if (running) return running
  const p = runSync(remote, d).finally(() => inflight.delete(d))
  inflight.set(d, p)
  return p
}
