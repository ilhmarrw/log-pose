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

  if (!data) return <main className="paper min-h-dvh p-6 font-log text-sepia">{t('common.loading')}</main>
  const weeks = historyWeeks(data.sessions, data.goals, localDate())

  return (
    <div className="paper min-h-dvh font-log text-ink">
      <main className="mx-auto flex max-w-lg flex-col px-6 pb-10 pt-10">
        <p className="text-sm italic tracking-wide text-sepia">{t('history.kicker')}</p>
        <h1 className="text-5xl leading-tight">{t('nav.history')}</h1>
        {weeks.length === 0 && <p className="mt-6 text-lg italic text-sepia">{t('history.empty')}</p>}

        {weeks.map((w, i) => (
          <section key={w.weekStart} className="flex flex-col">
            <div aria-hidden className={`text-center text-faded ${i === 0 ? 'my-5' : 'my-8'}`}>
              {i === 0 ? '✦ ─────── ⚓ ─────── ✦' : '✦'}
            </div>
            <h2 className="text-2xl">{formatWeek(w.weekStart, lang)}</h2>
            <p className="italic text-sepia">
              {t('history.week', { sessions: w.summary.sessions, km: round1(w.summary.km), load: Math.round(w.summary.load) })}
            </p>
            {w.items.map((item) =>
              item.kind === 'session' ? (
                <SessionRow key={item.session.id} session={item.session} showDate={formatDay(item.session.date, lang, true)} />
              ) : (
                <Link
                  key={`missed-${item.date}`}
                  to={`/log?date=${item.date}&type=easy`}
                  className="block border-b border-dashed border-seal/40 py-2 active:bg-ink/5"
                >
                  <span className="block text-sm italic text-sepia">{formatDay(item.date, lang, true)}</span>
                  <span className="text-xl italic text-seal">~ {t('history.missed')} ~</span>
                </Link>
              ),
            )}
          </section>
        ))}
      </main>
    </div>
  )
}
