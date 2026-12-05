import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Goal, Session } from '../lib/types'

/**
 * Every non-deleted session and goal, re-read whenever the tables change (local save or sync).
 * undefined while the first read is in flight.
 */
// ponytail: loads everything into memory (~1000 rows/year for one user); switch to indexed date-range queries if it gets slow.
export function useData(): { sessions: Session[]; goals: Goal[] } | undefined {
  return useLiveQuery(async () => {
    const [sessions, goals] = await Promise.all([db.sessions.toArray(), db.goals.toArray()])
    return {
      sessions: sessions.filter((s) => s.deleted_at == null),
      goals: goals.filter((g) => g.deleted_at == null),
    }
  }, [])
}
