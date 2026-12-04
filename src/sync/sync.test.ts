import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createDb, db, type LogPoseDb } from '../db/db'
import { deleteSession, saveSession } from '../db/repo'
import type { Session, SessionDraft } from '../lib/types'
import { mergeRow } from './merge'
import { sync, type Remote, type Table } from './sync'

type Row = Record<string, unknown> & { id: string; updated_at: string }

/** In-memory stand-in for Supabase: same last-write-wins rule as the SQL trigger, empty columns come back as null. */
class FakeRemote implements Remote {
  rows: Record<Table, Map<string, Row>> = { sessions: new Map(), goals: new Map() }
  pushCalls = 0
  fail = false
  beforePush?: () => Promise<void>
  private clock = 0

  async push(table: Table, rows: object[]) {
    this.pushCalls += 1
    const hook = this.beforePush
    this.beforePush = undefined
    if (hook) await hook()
    if (this.fail) throw new Error('network down')
    for (const r of rows as Row[]) {
      const prev = this.rows[table].get(r.id)
      if (prev && Date.parse(r.updated_at) <= Date.parse(prev.updated_at)) continue
      this.clock += 1
      const syncedAt = new Date(Date.UTC(2026, 0, 1) + this.clock * 1000).toISOString().replace('Z', '+00:00')
      this.rows[table].set(r.id, {
        rpe: null, notes: null, distance_km: null, user_id: 'user-1',
        ...JSON.parse(JSON.stringify(r)),
        updated_at: r.updated_at.replace('Z', '+00:00'),
        synced_at: syncedAt,
      })
    }
  }

  async pull(table: Table, since: string | null) {
    return [...this.rows[table].values()]
      .filter((r) => since == null || Date.parse(r.synced_at as string) > Date.parse(since))
      .map((r) => ({ ...r }))
  }

  get(table: Table, id: string) {
    return this.rows[table].get(id)
  }
}

const run: SessionDraft = {
  date: '2026-12-06', type: 'long', status: 'done',
  distance_km: 18, duration_sec: 9900, rpe: 5, knee_pain: 1, calf_pain: 0,
}

let fake: FakeRemote
let phoneB: LogPoseDb

beforeEach(async () => {
  fake = new FakeRemote()
  await db.delete()
  await db.open()
  phoneB = createDb('phone-b')
  await phoneB.delete()
  await phoneB.open()
})
afterAll(async () => {
  await phoneB.delete()
})

describe('mergeRow', () => {
  it('takes remote only when it is strictly newer', () => {
    expect(mergeRow(undefined, { updated_at: '2026-12-01T00:00:00.000Z' })).toBe('take-remote')
    expect(mergeRow({ updated_at: '2026-12-02T00:00:00.000Z' }, { updated_at: '2026-12-01T00:00:00.000Z' })).toBe('keep-local')
    expect(mergeRow({ updated_at: '2026-12-01T00:00:00.000Z' }, { updated_at: '2026-12-01T00:00:00.000Z' })).toBe('keep-local')
  })

  it('compares instants, not strings', () => {
    // Postgres writes +00:00 where JS writes Z
    expect(mergeRow({ updated_at: '2026-12-01T00:00:00.000Z' }, { updated_at: '2026-12-01T00:00:00+00:00' })).toBe('keep-local')
    expect(mergeRow({ updated_at: '2026-12-01T00:00:00.000Z' }, { updated_at: '2026-12-01T00:00:00.001+00:00' })).toBe('take-remote')
  })
})

describe('sync', () => {
  it('pushes dirty rows, marks them clean and records the last sync', async () => {
    const s = await saveSession(run)
    const res = await sync(fake)
    expect(res.pushed).toBe(1)
    expect((await db.sessions.get(s.id))?.dirty).toBe(0)
    expect(fake.get('sessions', s.id)).not.toHaveProperty('dirty')
    expect(await db.meta.get('lastSync')).toBeDefined()
  })

  it('keeps an edit made during the push dirty, and pushes it next time', async () => {
    const s = await saveSession(run)
    fake.beforePush = async () => {
      await saveSession({ ...run, notes: 'mid-sync' }, s.id)
    }
    await sync(fake)
    expect((await db.sessions.get(s.id))?.dirty).toBe(1)
    await sync(fake)
    expect(fake.get('sessions', s.id)?.notes).toBe('mid-sync')
    expect((await db.sessions.get(s.id))?.dirty).toBe(0)
  })

  it('keeps rows dirty when the push fails', async () => {
    const s = await saveSession(run)
    fake.fail = true
    await expect(sync(fake)).rejects.toThrow('network down')
    expect((await db.sessions.get(s.id))?.dirty).toBe(1)
  })

  it('brings a row from phone A to phone B, with nulls and user_id cleaned up', async () => {
    const s = await saveSession({ date: '2026-12-07', type: 'push', status: 'skipped' })
    await sync(fake)
    await sync(fake, phoneB)
    const onB = await phoneB.sessions.get(s.id)
    expect(onB?.status).toBe('skipped')
    expect(onB?.dirty).toBe(0)
    expect(onB?.deleted_at).toBeNull()
    expect(onB).not.toHaveProperty('rpe')
    expect(onB).not.toHaveProperty('user_id')
    expect(onB?.updated_at).toBe(s.updated_at) // normalised back to the JS format
  })

  it('lets a delete on phone A win over a stale copy on phone B', async () => {
    const s = await saveSession(run)
    await sync(fake)
    await sync(fake, phoneB)

    // B edits offline, but its clock is behind A's delete
    const stale: Session = { ...(await phoneB.sessions.get(s.id))!, notes: 'stale', dirty: 1 }
    await deleteSession(s.id)
    await sync(fake)
    await phoneB.sessions.put(stale)

    await sync(fake, phoneB)
    expect(fake.get('sessions', s.id)?.deleted_at).not.toBeNull()
    expect((await phoneB.sessions.get(s.id))?.deleted_at).not.toBeNull()
  })

  it('does not let an older remote row overwrite a newer local edit', async () => {
    const s = await saveSession(run)
    await sync(fake)
    await sync(fake, phoneB)
    const newer: Session = { ...(await phoneB.sessions.get(s.id))!, notes: 'newer on B', updated_at: '2099-01-01T00:00:00.000Z', dirty: 1 }
    await phoneB.sessions.put(newer)
    await phoneB.meta.clear() // force a full pull
    // pull only, so B's newer edit is not pushed first
    const pulledOnly: Remote = { push: async () => {}, pull: (t, since) => fake.pull(t, since) }
    await sync(pulledOnly, phoneB)
    expect((await phoneB.sessions.get(s.id))?.notes).toBe('newer on B')
  })

  it('is idempotent across the cursor overlap', async () => {
    await saveSession(run)
    await saveSession({ ...run, date: '2026-12-07' })
    await sync(fake)
    await sync(fake, phoneB)
    await sync(fake, phoneB)
    expect(await phoneB.sessions.count()).toBe(2)
    expect(await phoneB.sessions.where('dirty').equals(1).count()).toBe(0)
  })

  it('pushes in batches of 500', async () => {
    const rows: Session[] = Array.from({ length: 1201 }, (_, i) => ({
      ...run, id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      created_at: '2026-12-06T00:00:00.000Z', updated_at: '2026-12-06T00:00:00.000Z',
      deleted_at: null, dirty: 1,
    }))
    await db.sessions.bulkPut(rows)
    await sync(fake)
    expect(fake.pushCalls).toBe(3)
    expect(await db.sessions.where('dirty').equals(1).count()).toBe(0)
  })

  it('shares one run between concurrent calls', async () => {
    await saveSession(run)
    const a = sync(fake)
    const b = sync(fake)
    expect(a).toBe(b)
    await a
    expect(fake.pushCalls).toBe(1)
  })
})
