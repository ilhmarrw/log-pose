import { Link } from 'react-router'
import { sessionFacts } from '../lib/pace'
import { useData } from '../hooks/useData'
import { useT } from '../i18n/useT'
import { goalForDate, painWarning, runStreak, weekSummaries } from '../lib/analytics'
import { addDays, dayIndex, localDate } from '../lib/dates'
import { bigGoalProgress, formatDay } from './summary'

const round1 = (n: number) => Math.round(n * 10) / 10

/** Hand-drawn tally: inked strokes for what's done, faint dashed strokes up to the target. Capped at 20. */
function Tally({ n, target }: { n: number; target?: number }) {
  const total = Math.min(Math.max(n, target ?? 0), 20)
  const groups = Array.from({ length: Math.ceil(total / 5) }, (_, g) => g * 5)
  const ink = (i: number) =>
    i < n ? { stroke: 'var(--color-ink)' } : { stroke: 'var(--color-faded)', strokeDasharray: '2 3' }
  return (
    <svg width={groups.length * 34} height={22} className="shrink-0" aria-hidden>
      {groups.map((g, gi) => (
        <g key={g} transform={`translate(${gi * 34},0)`} strokeWidth={2} strokeLinecap="round">
          {[0, 1, 2, 3].map((i) => g + i < total && <line key={i} x1={4 + i * 6} y1={3} x2={3 + i * 6} y2={19} {...ink(g + i)} />)}
          {g + 4 < total && <line x1={0} y1={15} x2={26} y2={7} {...ink(g + 4)} />}
        </g>
      ))}
    </svg>
  )
}

function VoyageRoute({ pct }: { pct: number }) {
  const d = 'M16 60 C 70 10, 110 90, 170 50 S 260 20, 300 46'
  return (
    <svg viewBox="0 0 320 80" className="w-full" aria-hidden>
      <path d={d} fill="none" stroke="var(--color-sepia)" strokeWidth={2} strokeDasharray="4 6" opacity={0.5} />
      <path d={d} fill="none" stroke="var(--color-seal)" strokeWidth={2.5} pathLength={100} strokeDasharray={`${pct} 100`} />
      <g stroke="var(--color-seal)" strokeWidth={3} strokeLinecap="round">
        <line x1={292} y1={38} x2={308} y2={54} />
        <line x1={308} y1={38} x2={292} y2={54} />
      </g>
      <circle cx={16} cy={60} r={5} fill="var(--color-sea)" />
    </svg>
  )
}

const note = 'border-l-2 border-seal pl-3 italic text-seal'

export default function Today() {
  const { t, lang } = useT()
  const data = useData()
  const today = localDate()

  if (!data) return <main className="paper min-h-dvh p-6 font-log text-sepia">{t('common.loading')}</main>
  const { sessions, goals } = data

  const goal = goalForDate(goals, today)
  const week = weekSummaries(sessions, goals, addDays(today, -7), today).at(-1)!
  const firstDate = sessions.reduce((m, s) => (s.date < m ? s.date : m), today)
  const streak = runStreak(weekSummaries(sessions, goals, firstDate, today), today)
  const pain = painWarning(sessions)
  const big = bigGoalProgress(sessions, goal, today)
  const todays = sessions.filter((s) => s.date === today).sort((a, b) => b.created_at.localeCompare(a.created_at))

  const tallies = [
    [t('today.sessions'), week.sessions, goal?.sessions_per_week],
    [t('today.runs'), week.runs, goal?.runs_per_week],
  ] as const

  return (
    <div className="paper min-h-dvh font-log text-ink">
      <main className="mx-auto flex max-w-lg flex-col px-6 pb-28 pt-10">
        <p className="text-sm italic tracking-wide text-sepia">{t('today.kicker')}</p>
        <h1 className="text-5xl leading-tight">{formatDay(today, lang, true)}</h1>
        {goal?.run_days.includes(dayIndex(today)) && <p className="mt-1 italic text-seal">~ {t('today.run_day')} ~</p>}
        <div aria-hidden className="my-5 text-center text-faded">✦ ─────── ⚓ ─────── ✦</div>

        <div className="flex flex-col gap-3">
          {pain && (
            <p role="alert" className={note}>
              {t(pain.reason === 'high' ? 'warn.pain_high' : 'warn.pain_rising', { part: t(`part.${pain.part}`) })}
            </p>
          )}
          {week.loadFlag && <p className={note}>{t('warn.load')}</p>}
          {week.volumeFlag && <p className={note}>{t('warn.volume')}</p>}
        </div>

        <section className="mt-2">
          {todays.length === 0 ? (
            <p className="border-b border-ink/20 py-2 text-lg italic text-sepia">{t('today.empty')}</p>
          ) : (
            todays.map((s) => {
              const [first, ...rest] = sessionFacts(s)
              return (
                <Link key={s.id} to={`/log/${s.id}`} className="block border-b border-ink/20 py-2 active:bg-ink/5">
                  <div className="flex items-baseline gap-2 text-xl">
                    <span className={s.status === 'skipped' ? 'text-sepia line-through' : ''}>{t(`type.${s.type}`)}</span>
                    {s.status !== 'done' && <span className="text-sm italic text-seal">({t(`status.${s.status}`)})</span>}
                    <span className="mb-1.5 flex-1 border-b-2 border-dotted border-faded" />
                    {first && <span className="text-lg">{first}</span>}
                  </div>
                  {rest.length > 0 && <p className="text-sm text-sepia">{rest.join(' · ')}</p>}
                  {s.notes && <p className="truncate text-sm italic text-sepia">“{s.notes}”</p>}
                </Link>
              )
            })
          )}
        </section>

        <h2 className="mt-8 text-2xl">{t('today.this_week')}</h2>
        {streak > 0 && <p className="italic text-sepia">{t('today.streak', { n: streak })}</p>}
        <dl className="mt-3 flex flex-col gap-3 text-lg">
          {tallies.map(([label, n, target]) => (
            <div key={label} className="flex items-center gap-3">
              <dt className="w-20">{label}</dt>
              <dd className="flex flex-1 items-center justify-between gap-2">
                <Tally n={n} target={target} />
                <span className="tabular-nums">
                  {n}
                  {target !== undefined && <span className="text-faded"> / {target}</span>}
                </span>
              </dd>
            </div>
          ))}
          <div className="flex items-baseline gap-3">
            <dt className="w-20">{t('today.km')}</dt>
            <dd className="tabular-nums">
              {round1(week.km)}
              {goal?.km_per_week !== undefined && <span className="text-faded"> / {goal.km_per_week}</span>}
            </dd>
          </div>
          <div className="flex items-baseline gap-3">
            <dt className="w-20">{t('today.load')}</dt>
            <dd className="tabular-nums">{Math.round(week.load)}</dd>
          </div>
        </dl>

        {big && (
          <section className="mt-8 rounded-lg border border-faded bg-parchment-deep/50 p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-2xl">{t('today.big_goal', { km: big.targetKm })}</h2>
              {big.daysLeft !== null && (
                <span className={`text-sm ${big.daysLeft < 0 ? 'text-seal' : 'text-sepia'}`}>
                  {big.daysLeft < 0 ? t('today.overdue', { n: -big.daysLeft }) : t('today.days_left', { n: big.daysLeft })}
                </span>
              )}
            </div>
            <VoyageRoute pct={big.pct} />
            <p className="text-sm italic text-sepia">{t('today.longest', { km: round1(big.longestKm) })}</p>
          </section>
        )}

        {!goal && (
          <Link to="/settings" className="mt-8 italic text-sepia underline">
            {t('today.no_goal')}
          </Link>
        )}
      </main>

      {/* Pinned to the right edge of the max-w-lg column, not the viewport, so it stays near the content on wide screens. */}
      <Link
        to="/log"
        aria-label={t('today.log')}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-[max(1.5rem,calc(50%-16rem+1.5rem))] grid size-20 -rotate-8 place-items-center rounded-full bg-seal font-pirate text-2xl text-parchment shadow-[0_0_0_4px_#8a241c,0_0_0_7px_rgb(138_36_28/0.35),0_6px_14px_rgb(60_20_10/0.45),inset_0_-4px_8px_rgb(0_0_0/0.3)] transition active:scale-90"
      >
        Log
      </Link>
    </div>
  )
}
