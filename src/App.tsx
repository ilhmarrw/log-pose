import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Login from './auth/Login'
import { useAuthSession } from './auth/useAuthSession'
import TabBar from './components/TabBar'
import { useT } from './i18n/useT'
import History from './screens/History'
import LogSheet from './screens/LogSheet'
import Settings from './screens/Settings'
import Today from './screens/Today'
import { startAutoSync } from './sync/supabase'

// Recharts is the bulk of the bundle; keep it out of the first load.
const Stats = lazy(() => import('./screens/Stats'))

export default function App() {
  const { session, loading } = useAuthSession()
  const { t } = useT()
  const userId = session?.user.id

  // Keyed on the user, not the session object, so token refreshes don't restart sync.
  useEffect(() => {
    if (!userId) return
    return startAutoSync()
  }, [userId])

  if (loading) {
    return <main className="paper grid min-h-dvh place-items-center font-log text-lg italic text-sepia">{t('common.loading')}</main>
  }
  if (!session) return <Login />

  return (
    <BrowserRouter>
      {/* Parchment lives here, not per screen, so it also covers the tab-bar padding and the lazy Stats fallback. */}
      <div className="paper min-h-dvh pb-[calc(4.5rem+env(safe-area-inset-bottom))] font-log text-ink">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/history" element={<History />} />
          <Route path="/stats" element={<Suspense fallback={null}><Stats /></Suspense>} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/log" element={<LogSheet />} />
          <Route path="/log/:id" element={<LogSheet />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <TabBar />
    </BrowserRouter>
  )
}
