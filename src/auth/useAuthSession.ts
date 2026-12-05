import type { Session as AuthSession } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from '../sync/supabase'

/** The stored Supabase session; works offline because supabase-js keeps it in localStorage. */
export function useAuthSession(): { session: AuthSession | null; loading: boolean } {
  const [state, setState] = useState<{ session: AuthSession | null; loading: boolean }>({
    session: null,
    loading: true,
  })

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setState({ session: data.session, loading: false })
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false })
    })
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
  }, [])

  return state
}
