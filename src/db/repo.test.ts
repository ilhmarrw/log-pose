import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GoalDraft, SessionDraft } from '../lib/types'
import { db } from './db'
import {
  ValidationError,
  clearLocal,
  deleteSession,
  onLocalWrite,
  pendingCount,
  saveGoal,
  saveSession,
} from './repo'

const run: SessionDraft = {
  date: '2026-12-06', type: 'long', status: 'done',
  distance_km: 18, duration_sec: 9900, rpe: 5, knee_pain: 1, calf_pain: 0,
}
const goal: GoalDraft = {
  effective_from: '2026-12-01', runs_per_week: 3, km_per_week: 25, run_days: [1, 3, 6],
  sessions_per_week: 10, zones: {},
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('saveSession', () => {
  it('creates a dirty row with a uuid', async () => {
    const s = await saveSession(run)
    expect(s.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(s.dirty).toBe(1)
    expect(s.deleted_at).toBeNull()
    expect((await db.sessions.get(s.id))?.distance_km).toBe(18)
  })

  it('rejects invalid drafts without writing', async () => {
    const err = await saveSession({ ...run, distance_km: 0 }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ValidationError)
    expect((err as ValidationError).errors).toHaveProperty('distance_km')
    expect(await db.sessions.count()).toBe(0)
  })

  it('keeps created_at and bumps updated_at on edit', async () => {
    const s = await saveSession(run)
    await db.sessions.update(s.id, { dirty: 0 })
    const edited = await saveSession({ ...run, notes: 'x' }, s.id)
    expect(edited.id).toBe(s.id)
    expect(edited.created_at).toBe(s.created_at)
    expect(edited.updated_at > s.updated_at).toBe(true)
    expect(edited.dirty).toBe(1)
    expect(await db.sessions.count()).toBe(1)
  })

  it('keeps updated_at strictly increasing within the same millisecond', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-06T01:00:00.000Z'))
    const s = await saveSession(run)
    const e1 = await saveSession({ ...run, notes: 'a' }, s.id)
    const e2 = await saveSession({ ...run, notes: 'b' }, s.id)
    expect(e1.updated_at > s.updated_at).toBe(true)
    expect(e2.updated_at > e1.updated_at).toBe(true)
  })

  it('fails on an unknown id', async () => {
    await expect(saveSession(run, 'nope')).rejects.toThrow('not found')
  })
})

describe('deleteSession', () => {
  it('soft-deletes and marks dirty', async () => {
    const s = await saveSession(run)
    await db.sessions.update(s.id, { dirty: 0 })
    await deleteSession(s.id)
    const row = await db.sessions.get(s.id)
    expect(row?.deleted_at).not.toBeNull()
    expect(row?.dirty).toBe(1)
    expect(row!.updated_at > s.updated_at).toBe(true)
  })

  it('fails on an unknown id', async () => {
    await expect(deleteSession('nope')).rejects.toThrow('not found')
  })
})

describe('saveGoal', () => {
  it('validates and saves like sessions', async () => {
    const g = await saveGoal(goal)
    expect(g.dirty).toBe(1)
    await expect(saveGoal({ ...goal, runs_per_week: 9 })).rejects.toBeInstanceOf(ValidationError)
    const edited = await saveGoal({ ...goal, runs_per_week: 4 }, g.id)
    expect(edited.created_at).toBe(g.created_at)
    expect((await db.goals.get(g.id))?.runs_per_week).toBe(4)
  })
})

describe('pending, listeners, clear', () => {
  it('counts dirty rows across tables', async () => {
    const s = await saveSession(run)
    await saveGoal(goal)
    expect(await pendingCount()).toBe(2)
    await db.sessions.update(s.id, { dirty: 0 })
    expect(await pendingCount()).toBe(1)
  })

  it('notifies listeners after writes until unsubscribed', async () => {
    const cb = vi.fn()
    const off = onLocalWrite(cb)
    const s = await saveSession(run)
    await deleteSession(s.id)
    expect(cb).toHaveBeenCalledTimes(2)
    off()
    await saveGoal(goal)
    expect(cb).toHaveBeenCalledTimes(2)
  })

  it('wipes every table including meta', async () => {
    await saveSession(run)
    await saveGoal(goal)
    await db.meta.put({ key: 'cursor:sessions', value: 'x' })
    await clearLocal()
    expect(await db.sessions.count()).toBe(0)
    expect(await db.goals.count()).toBe(0)
    expect(await db.meta.count()).toBe(0)
  })
})
