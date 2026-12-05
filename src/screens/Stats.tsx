import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, ReferenceArea, ReferenceLine, Tooltip, XAxis, YAxis,
} from 'recharts'
import Chart, { type LegendItem } from '../components/Chart'
import { useData } from '../hooks/useData'
import { useT } from '../i18n/useT'
import {
  applyFilter, cadenceSeries, efficiencySeries, goalForDate, hrSeries, PAIN_THRESHOLD, paceSeries, painSeries, roundsSeries,
  rpeSeries,
} from '../lib/analytics'
import { addDays, localDate } from '../lib/dates'
import { formatPace } from '../lib/pace'
import { TYPES, type Category, type RunType, type SessionType } from '../lib/types'
import { filterKind, paceRows, parseFilter, parseRange, RANGES, rangeStart, weekRows } from './statsData'
import { formatDay, formatWeek } from './summary'

// Validated categorical order (parchment surface #efe2c4, adjacent pairs incl. CVD); each entity keeps its slot whatever the filter shows.
// Seal red stays out of the series: it is reserved for warnings.
const SERIES = ['#1d6fa0', '#b5651d', '#8a3d73', '#4f8a2a', '#7a4fb0']
const CATS = Object.keys(TYPES) as Category[]
const CAT_COLOR = Object.fromEntries(CATS.map((c, i) => [c, SERIES[i]])) as Record<Category, string>
const RUN_COLOR = Object.fromEntries(TYPES.run.map((r, i) => [r, SERIES[i]])) as Record<RunType, string>
const WARN = '#9b2b22'
const SURFACE = '#efe2c4'
const MUTED = '#7a5a3a'
const RULE = 'rgb(59 42 26 / 0.15)'
const AXIS = '#a08660'
const TICK = { fill: MUTED, fontSize: 13, fontFamily: "'IM Fell English', Georgia, serif" }

const round1 = (v: unknown) => (typeof v === 'number' ? Math.round(v * 10) / 10 : (v as ReactNode))

const grid = <CartesianGrid stroke={RULE} vertical={false} />
const yAxis = (props: Partial<React.ComponentProps<typeof YAxis>> = {}) => (
  <YAxis width={36} tick={TICK} stroke={AXIS} tickLine={false} allowDecimals={false} {...props} />
)
const line = (key: string, color: string, name: string) => (
  <Line key={key} dataKey={key} name={name} stroke={color} strokeWidth={2} dot={{ r: 4, fill: color, strokeWidth: 0 }} connectNulls />
)
const goalLine = (key: string, color: string, name: string) => (
  <Line dataKey={key} name={name} type="stepAfter" stroke={color} strokeWidth={2} strokeDasharray="5 4" dot={false} />
)

export default function Stats() {
  const { t, lang } = useT()
  const data = useData()
  const [params, setParams] = useSearchParams()
  const f = parseFilter(params.get('f'))
  const range = parseRange(params.get('r'))
  const set = (key: 'f' | 'r', value: string) =>
    setParams((p) => { p.set(key, value); return p }, { replace: true })

  if (!data) return <main className="paper min-h-dvh p-6 font-log text-sepia">{t('common.loading')}</main>

  const today = localDate()
  const filtered = applyFilter(data.sessions, f)
  const from = rangeStart(range, filtered, today)
  const inRange = filtered.filter((s) => s.date >= from)
  // One extra week in front so the first visible week's jump flag compares against real data.
  const rows = weekRows(filtered, data.goals, addDays(from, -7), today).slice(1)
  const kind = filterKind(f)
  const goal = goalForDate(data.goals, today)
  const showGoals = f === 'all' || f === 'cat:run'
  const noWeeks = inRange.length === 0
  const day = (d: string) => formatDay(d, lang)

  const xAxis = (key: 'week' | 'date', flag?: 'volumeFlag' | 'loadFlag') => {
    const flagged = new Set(flag ? rows.filter((r) => r[flag]).map((r) => r.week) : [])
    return (
      <XAxis
        dataKey={key}
        tickFormatter={(d: string) => day(d) + (flagged.has(d) ? ' ⚠' : '')}
        tick={TICK}
        stroke={AXIS}
        tickLine={false}
        minTickGap={12}
      />
    )
  }
  const tip = (label: 'week' | 'date', value: (v: unknown) => ReactNode = round1) => (
    <Tooltip
      cursor={label === 'week' ? { fill: 'rgb(59 42 26 / 0.08)' } : { stroke: AXIS }}
      contentStyle={{ background: '#f4ead2', border: `1px solid ${AXIS}`, borderRadius: 6, fontFamily: TICK.fontFamily }}
      labelStyle={{ color: MUTED, fontStyle: 'italic' }}
      itemStyle={{ color: '#3b2a1a' }}
      formatter={(v) => value(v)}
      labelFormatter={(l, payload) => {
        if (label === 'week') return formatWeek(String(l), lang)
        const type = payload?.[0]?.payload?.type as SessionType | undefined
        return type ? `${day(String(l))} · ${t(`type.${type}`)}` : day(String(l))
      }}
    />
  )

  const stacked = (prefix: 'load_' | 'min_', title: string) => {
    const cats = CATS.filter((c) => rows.some((r) => r[`${prefix}${c}`] > 0))
    return (
      <Chart title={title} empty={noWeeks} legend={cats.map((c) => ({ label: t(`cat.${c}`), color: CAT_COLOR[c] }))}
        note={prefix === 'load_' && rows.some((r) => r.loadFlag) ? t('stats.flagged') : undefined}>
        <BarChart data={rows}>
          {grid}{xAxis('week', prefix === 'load_' ? 'loadFlag' : undefined)}{yAxis()}{tip('week')}
          {cats.map((c, i) => (
            <Bar key={c} dataKey={`${prefix}${c}`} name={t(`cat.${c}`)} stackId="a" fill={CAT_COLOR[c]} stroke={SURFACE}
              strokeWidth={2} maxBarSize={28} radius={i === cats.length - 1 ? [4, 4, 0, 0] : 0} />
          ))}
        </BarChart>
      </Chart>
    )
  }

  const weekBar = (key: 'km' | 'longestKm' | 'minutes' | 'load' | 'runs', title: string, opts: { goalKey?: 'goalKm' | 'goalRuns'; flag?: 'volumeFlag' | 'loadFlag'; refY?: number; refLabel?: string } = {}) => {
    const legend: LegendItem[] = [{ label: title, color: SERIES[0] }]
    if (opts.goalKey && showGoals) legend.push({ label: t('stats.goal'), color: MUTED, dashed: true })
    if (opts.refY) legend.push({ label: opts.refLabel!, color: MUTED, dashed: true })
    return (
      <Chart title={title} empty={noWeeks} legend={legend}
        note={opts.flag && rows.some((r) => r[opts.flag!]) ? t('stats.flagged') : undefined}>
        <ComposedChart data={rows}>
          {grid}{xAxis('week', opts.flag)}{yAxis()}{tip('week')}
          <Bar dataKey={key} name={title} fill={SERIES[0]} maxBarSize={28} radius={[4, 4, 0, 0]}>
            {opts.flag && rows.map((r) => <Cell key={r.week} fill={r[opts.flag!] ? WARN : SERIES[0]} />)}
          </Bar>
          {opts.goalKey && showGoals && goalLine(opts.goalKey, MUTED, t('stats.goal'))}
          {opts.refY && <ReferenceLine y={opts.refY} stroke={MUTED} strokeDasharray="5 4" ifOverflow="extendDomain" />}
        </ComposedChart>
      </Chart>
    )
  }

  const pain = painSeries(inRange)
  const painChart = (
    <Chart title={t('stats.pain')} empty={pain.length === 0}
      legend={[{ label: t('part.knee'), color: SERIES[0] }, { label: t('part.calf'), color: SERIES[1] }]}>
      <LineChart data={pain}>
        {grid}{xAxis('date')}{yAxis({ domain: [0, 10] })}{tip('date')}
        <ReferenceLine y={PAIN_THRESHOLD} stroke={WARN} strokeDasharray="5 4" />
        {line('knee', SERIES[0], t('part.knee'))}
        {line('calf', SERIES[1], t('part.calf'))}
      </LineChart>
    </Chart>
  )

  const single = (series: { date: string }[], key: string, title: string, decimals = false) => (
    <Chart title={title} empty={series.length === 0}>
      <LineChart data={series}>
        {grid}{xAxis('date')}{yAxis({ domain: ['auto', 'auto'], allowDecimals: decimals })}{tip('date')}
        {line(key, SERIES[0], title)}
      </LineChart>
    </Chart>
  )

  let charts: ReactNode
  if (kind === 'all') {
    charts = (
      <>
        {stacked('load_', t('stats.load_week'))}
        <Chart title={t('stats.sessions_week')} empty={noWeeks} legend={[
          { label: t('stats.sessions'), color: SERIES[0] }, { label: t('stats.runs'), color: SERIES[1] },
          { label: `${t('stats.goal')} ${t('stats.sessions').toLowerCase()}`, color: SERIES[0], dashed: true },
          { label: `${t('stats.goal')} ${t('stats.runs').toLowerCase()}`, color: SERIES[1], dashed: true },
        ]}>
          <ComposedChart data={rows} barGap={2}>
            {grid}{xAxis('week')}{yAxis()}{tip('week')}
            <Bar dataKey="sessions" name={t('stats.sessions')} fill={SERIES[0]} maxBarSize={20} radius={[4, 4, 0, 0]} />
            <Bar dataKey="runs" name={t('stats.runs')} fill={SERIES[1]} maxBarSize={20} radius={[4, 4, 0, 0]} />
            {goalLine('goalSessions', SERIES[0], `${t('stats.goal')} ${t('stats.sessions').toLowerCase()}`)}
            {goalLine('goalRuns', SERIES[1], `${t('stats.goal')} ${t('stats.runs').toLowerCase()}`)}
          </ComposedChart>
        </Chart>
        {painChart}
        {stacked('min_', t('stats.minutes_week'))}
      </>
    )
  } else if (kind === 'run') {
    const pace = paceSeries(inRange)
    const runTypes = TYPES.run.filter((r) => pace.some((p) => p.type === r))
    const zoneType = f.startsWith('type:') ? (f.slice(5) as RunType) : undefined
    const zone = zoneType && goal?.zones[zoneType]
    charts = (
      <>
        {painChart}
        {weekBar('km', t('stats.km_week'), { goalKey: 'goalKm', flag: 'volumeFlag' })}
        {weekBar('longestKm', t('stats.longest_week'), { refY: goal?.big_goal_km, refLabel: t('stats.big_goal') })}
        <Chart title={t('stats.pace')} empty={pace.length === 0}
          legend={runTypes.map((r) => ({ label: t(`type.${r}`), color: RUN_COLOR[r] }))}>
          <LineChart data={paceRows(pace)}>
            {grid}{xAxis('date')}
            {yAxis({ reversed: true, domain: ['dataMin - 15', 'dataMax + 15'], tickFormatter: (v: number) => formatPace(v), width: 44 })}
            {tip('date', (v) => formatPace(Number(v)))}
            {zone && <ReferenceArea y1={zone.min_sec} y2={zone.max_sec} fill={RUN_COLOR[zoneType]} fillOpacity={0.15} ifOverflow="extendDomain" />}
            {runTypes.map((r) => line(r, RUN_COLOR[r], t(`type.${r}`)))}
          </LineChart>
        </Chart>
        {single(efficiencySeries(inRange), 'mpb', t('stats.efficiency'), true)}
        {single(cadenceSeries(inRange), 'cadence', t('stats.cadence'))}
        {weekBar('runs', t('stats.runs_week'), { goalKey: 'goalRuns' })}
      </>
    )
  } else {
    charts = (
      <>
        {weekBar('minutes', t('stats.minutes_week'))}
        {weekBar('load', t('stats.load_week'), { flag: 'loadFlag' })}
        {pain.length > 0 && painChart}
        {single(rpeSeries(inRange), 'rpe', t('stats.rpe'))}
        {single(hrSeries(inRange), 'hr', t('stats.hr'))}
        {f === 'type:jump_rope' && single(roundsSeries(inRange), 'rounds', t('stats.rounds'))}
      </>
    )
  }

  return (
    <div className="paper min-h-dvh font-log text-ink">
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-6 pb-10 pt-10">
        <div>
          <p className="text-sm italic tracking-wide text-sepia">{t('stats.kicker')}</p>
          <h1 className="text-5xl leading-tight">{t('nav.stats')}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t('stats.filter')}
            value={f}
            onChange={(e) => set('f', e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-faded bg-transparent px-3 py-2 text-lg outline-none focus-visible:ring-2 focus-visible:ring-seal/50 [&_optgroup]:bg-ink [&_optgroup]:text-parchment [&_option]:bg-ink [&_option]:text-parchment"
          >
            <option value="all">{t('stats.all')}</option>
            <optgroup label={t('stats.categories')}>
              {CATS.map((c) => <option key={c} value={`cat:${c}`}>{t(`cat.${c}`)}</option>)}
            </optgroup>
            <optgroup label={t('stats.types')}>
              {CATS.flatMap((c) => TYPES[c]).map((ty) => <option key={ty} value={`type:${ty}`}>{t(`type.${ty}`)}</option>)}
            </optgroup>
          </select>
          <div className="flex rounded-md border border-faded p-0.5">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={r === range}
                onClick={() => set('r', r)}
                className={`rounded px-3 py-1.5 ${r === range ? 'bg-ink text-parchment' : 'text-sepia'}`}
              >
                {t(`stats.range.${r}`)}
              </button>
            ))}
          </div>
        </div>
        {charts}
      </main>
    </div>
  )
}
