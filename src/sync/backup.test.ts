import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../db/db'
import { clearLocal, onLocalWrite, saveGoal, saveSession } from '../db/repo'
import type { SessionDraft } from '../lib/types'
import { ImportError, exportJson, importJson } from './backup'

const run: SessionDraft = {
  date: '2026-12-06', type: 'long', status: 'done',
  distance_km: 18, duration_sec: 9900, rpe: 5, knee_pain: 1, calf_pain: 0,
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('exportJson', () => {
  it('writes a readable file with every row, deleted ones included, and no local flags', async () => {
    const s = await saveSession(run)
    await saveSession({ ...run, date: '2026-12-07' })
    await db.sessions.update(s.id, { deleted_at: '2026-12-08T00:00:00.000Z' })
    await saveGoal({ effective_from: '2026-12-01', runs_per_week: 3, km_per_week: 25, run_days: [1, 3, 6], sessions_per_week: 10, zones: {} })
    await db.meta.put({ key: 'cursor:sessions', value: 'x' })

    const text = await exportJson()
    const file = JSON.parse(text)
    expect(text).toContain('\n  "app": "log-pose"')
    expect(file).toMatchObject({ app: 'log-pose', version: 1 })
    expect(file.sessions).toHaveLength(2)
    expect(file.goals).toHaveLength(1)
    expect(file.sessions[0]).not.toHaveProperty('dirty')
    expect(file).not.toHaveProperty('meta')
  })
})

describe('importJson', () => {
  it('restores an export into an empty device, marked dirty for sync', async () => {
    const s = await saveSession(run)
    const text = await exportJson()
    await clearLocal()

    expect(await importJson(text)).toEqual({ imported: 1, skipped: 0 })
    const row = await db.sessions.get(s.id)
    expect(row?.distance_km).toBe(18)
    expect(row?.dirty).toBe(1)
  })

  it('does not overwrite a newer local edit with an older row from the file', async () => {
    const s = await saveSession(run)
    const text = await exportJson()
    await saveSession({ ...run, notes: 'newer' }, s.id)

    expect(await importJson(text)).toEqual({ imported: 0, skipped: 1 })
    expect((await db.sessions.get(s.id))?.notes).toBe('newer')
  })

  it('cleans nulls, user_id and synced_at like a server row', async () => {
    const s = await saveSession({ date: '2026-12-07', type: 'push', status: 'skipped' })
    const file = JSON.parse(await exportJson())
    Object.assign(file.sessions[0], { rpe: null, notes: null, user_id: 'u1', synced_at: '2026-12-07T00:00:00+00:00' })
    await clearLocal()

    await importJson(JSON.stringify(file))
    const row = await db.sessions.get(s.id)
    expect(row).not.toHaveProperty('rpe')
    expect(row).not.toHaveProperty('user_id')
    expect(row).not.toHaveProperty('synced_at')
    expect(row?.deleted_at).toBeNull()
  })

  it('triggers auto-sync after a successful import', async () => {
    await saveSession(run)
    const text = await exportJson()
    await clearLocal()
    const cb = vi.fn()
    const off = onLocalWrite(cb)
    await importJson(text)
    off()
    expect(cb).toHaveBeenCalledTimes(1)
  })

  describe('rejects the whole file and writes nothing', () => {
    async function expectRejected(mutate: (file: Record<string, any>) => unknown, message?: RegExp) {
      await saveSession(run)
      await saveSession({ ...run, date: '2026-12-07' })
      const file = JSON.parse(await exportJson())
      await clearLocal()
      const text = typeof mutate === 'function' ? JSON.stringify(mutate(file) ?? file) : ''
      const err = await importJson(text).catch((e: unknown) => e)
      expect(err).toBeInstanceOf(ImportError)
      if (message) expect((err as Error).message).toMatch(message)
      expect(await db.sessions.count()).toBe(0)
      expect(await db.goals.count()).toBe(0)
    }

    it('when it is not JSON', async () => {
      await expect(importJson('nope')).rejects.toBeInstanceOf(ImportError)
    })

    it('when it is not a Log Pose v1 file', async () => {
      await expectRejected((f) => ({ ...f, app: 'strava' }))
      await expectRejected((f) => ({ ...f, version: 2 }))
      await expectRejected((f) => ({ ...f, sessions: 'x' }))
    })

    it('when one row is invalid, even if the others are fine', async () => {
      await expectRejected((f) => { f.sessions[1].rpe = 99 }, /sessions\[1\].*rpe/)
    })

    it('when ids or timestamps are broken', async () => {
      await expectRejected((f) => { f.sessions[0].id = 'not-a-uuid' }, /id/)
      await expectRejected((f) => { f.sessions[0].updated_at = 'yesterday' }, /updated_at/)
      await expectRejected((f) => { f.sessions[0].deleted_at = 'soon' }, /deleted_at/)
    })
  })
})
