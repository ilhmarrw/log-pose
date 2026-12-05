import { Link } from 'react-router'
import SessionRow from '../components/SessionRow'
import { useData } from '../hooks/useData'
import { useT } from '../i18n/useT'
import { goalForDate, painWarning, runStreak, weekSummaries } from '../lib/analytics'
import { addDays, dayIndex, localDate } from '../lib/dates'
import { bigGoalProgress, formatDay } from './summary'

const round1 = (n: number) => Math.round(n * 10) / 10

function Bar({ label, value, target, unit = '' }: { label: string; value: number; target?: number; unit?: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-sm">
        <span className="text-slate-400">{label}</span>
        <span className="tabular-nums">
          {round1(value)}
          {target !== undefined && <span className="text-slate-500"> / {target}</span>}
          {unit}
        </span>
      </div>
      {target !== undefined && (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-400' : 'bg-sky-500'}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}

const card = 'rounded-xl bg-slate-800/50 p-4'

export default function Today() {
  const { t, lang } = useT()
  const data = useData()
  const today = localDate()

  if (!data) return <main className="p-4 text-slate-400">{t('common.loading')}</main>
  const { sessions, goals } = data

  const goal = goalForDate(goals, today)
  const week = weekSummaries(sessions, goals, addDays(today, -7), today).at(-1)!
  const firstDate = sessions.reduce((m, s) => (s.date < m ? s.date : m), today)
  const streak = runStreak(weekSummaries(sessions, goals, firstDate, today), today)
  const pain = painWarning(sessions)
  const big = bigGoalProgress(sessions, goal, today)
  const todays = sessions.filter((s) => s.date === today).sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 pt-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{formatDay(today, lang, true)}</h1>
        {goal?.run_days.includes(dayIndex(today)) && (
          <span className="rounded-full bg-sky-950 px-3 py-1 text-sm text-sky-300">{t('today.run_day')}</span>
        )}
      </header>

      {pain && (
        <p role="alert" className="rounded-xl bg-red-950 p-3 text-sm text-red-200">
          {t(pain.reason === 'high' ? 'warn.pain_high' : 'warn.pain_rising', { part: t(`part.${pain.part}`) })}
        </p>
      )}
      {week.loadFlag && <p className="rounded-xl bg-amber-950 p-3 text-sm text-amber-200">{t('warn.load')}</p>}
      {week.volumeFlag && <p className="rounded-xl bg-amber-950 p-3 text-sm text-amber-200">{t('warn.volume')}</p>}

      <Link to="/log" className="rounded-xl bg-sky-500 py-3.5 text-center text-lg font-semibold text-slate-950">
        {t('today.log')}
      </Link>

      <section className="flex flex-col gap-2">
        {todays.length === 0 ? (
          <p className="text-sm text-slate-500">{t('today.empty')}</p>
        ) : (
          todays.map((s) => <SessionRow key={s.id} session={s} />)
        )}
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">{t('today.this_week')}</h2>
          {streak > 0 && <span className="text-sm text-emerald-400">{t('today.streak', { n: streak })}</span>}
        </div>
        <Bar label={t('today.sessions')} value={week.sessions} target={goal?.sessions_per_week} />
        <Bar label={t('today.runs')} value={week.runs} target={goal?.runs_per_week} />
        <Bar label={t('today.km')} value={week.km} target={goal?.km_per_week} />
        <Bar label={t('today.load')} value={Math.round(week.load)} />
      </section>

      {big && (
        <section className={`${card} flex flex-col gap-2`}>
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">{t('today.big_goal', { km: big.targetKm })}</h2>
            {big.daysLeft !== null && (
              <span className={`text-sm ${big.daysLeft < 0 ? 'text-red-400' : 'text-slate-400'}`}>
                {big.daysLeft < 0 ? t('today.overdue', { n: -big.daysLeft }) : t('today.days_left', { n: big.daysLeft })}
              </span>
            )}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${big.pct}%` }} />
          </div>
          <span className="text-sm text-slate-400">{t('today.longest', { km: round1(big.longestKm) })}</span>
        </section>
      )}

      {!goal && (
        <Link to="/settings" className={`${card} text-sm text-slate-400 underline`}>
          {t('today.no_goal')}
        </Link>
      )}
    </main>
  )
}
