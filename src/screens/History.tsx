import { Link } from 'react-router'
import SessionRow from '../components/SessionRow'
import { useData } from '../hooks/useData'
import { useT } from '../i18n/useT'
import { localDate } from '../lib/dates'
import { formatDay, formatWeek, historyWeeks } from './summary'

const round1 = (n: number) => Math.round(n * 10) / 10

export default function History() {
  const { t, lang } = useT()
  const data = useData()

  if (!data) return <main className="p-4 text-slate-400">{t('common.loading')}</main>
  const weeks = historyWeeks(data.sessions, data.goals, localDate())

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-6 px-4 pt-6">
      <h1 className="text-2xl font-semibold">{t('nav.history')}</h1>
      {weeks.length === 0 && <p className="text-slate-400">{t('history.empty')}</p>}

      {weeks.map((w) => (
        <section key={w.weekStart} className="flex flex-col gap-2">
          <header className="flex items-baseline justify-between gap-2">
            <h2 className="font-semibold">{formatWeek(w.weekStart, lang)}</h2>
            <span className="text-xs text-slate-400">
              {t('history.week', { sessions: w.summary.sessions, km: round1(w.summary.km), load: Math.round(w.summary.load) })}
            </span>
          </header>
          {w.items.map((item) =>
            item.kind === 'session' ? (
              <SessionRow key={item.session.id} session={item.session} showDate={formatDay(item.session.date, lang, true)} />
            ) : (
              <Link
                key={`missed-${item.date}`}
                to={`/log?date=${item.date}&type=easy`}
                className="flex items-center gap-2 rounded-lg border border-dashed border-slate-700 px-3 py-2.5 text-sm text-slate-500"
              >
                <span className="text-xs">{formatDay(item.date, lang, true)}</span>
                {t('history.missed')}
              </Link>
            ),
          )}
        </section>
      ))}
    </main>
  )
}
