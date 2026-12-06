import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import type { Key } from '../i18n/dict'
import { useT } from '../i18n/useT'

const icon = (paths: ReactNode) => (
  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {paths}
  </svg>
)

const TABS: { to: string; label: Key; icon: ReactNode }[] = [
  {
    to: '/',
    label: 'nav.today',
    icon: icon(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>),
  },
  {
    to: '/history',
    label: 'nav.history',
    icon: icon(<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />),
  },
  {
    to: '/stats',
    label: 'nav.stats',
    icon: icon(<path d="M3 20h18M6 16v-5M11 16V6M16 16v-8M21 16v-3" />),
  },
  {
    to: '/settings',
    label: 'nav.settings',
    icon: icon(<><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></>),
  },
]

export default function TabBar() {
  const { t } = useT()
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t-[3px] border-double border-faded bg-parchment-deep/95 pb-[env(safe-area-inset-bottom)] font-log backdrop-blur">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <NavLink
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2 text-sm ${isActive ? 'text-seal underline decoration-2 underline-offset-4' : 'text-ink'}`
              }
            >
              {tab.icon}
              {t(tab.label)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
