import { createClient } from '@supabase/supabase-js'
import { onLocalWrite } from '../db/repo'
import { sync, type Remote } from './sync'

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

// PostgREST caps a response at 1000 rows by default.
const PAGE = 1000

export const supabaseRemote: Remote = {
  async push(table, rows) {
    const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' })
    if (error) throw error
  },

  async pull(table, since) {
    const all: Record<string, unknown>[] = []
    for (let from = 0; ; from += PAGE) {
      let q = supabase.from(table).select('*').order('synced_at').order('id').range(from, from + PAGE - 1)
      if (since) q = q.gt('synced_at', since)
      const { data, error } = await q
      if (error) throw error
      all.push(...data)
      if (data.length < PAGE) return all
    }
  },
}

const DEBOUNCE_MS = 2000

/** Sync on start, when back online, when the app returns to the foreground, and shortly after local writes. */
export function startAutoSync(): () => void {
  const run = () => {
    sync(supabaseRemote).catch((e: unknown) => console.warn('sync failed', e))
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const debounced = () => {
    clearTimeout(timer)
    timer = setTimeout(run, DEBOUNCE_MS)
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') run()
  }

  run()
  window.addEventListener('online', run)
  document.addEventListener('visibilitychange', onVisible)
  const off = onLocalWrite(debounced)

  return () => {
    clearTimeout(timer)
    window.removeEventListener('online', run)
    document.removeEventListener('visibilitychange', onVisible)
    off()
  }
}
