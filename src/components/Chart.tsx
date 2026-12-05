import type { ReactElement } from 'react'
import { ResponsiveContainer } from 'recharts'
import { useT } from '../i18n/useT'

export interface LegendItem {
  label: string
  color: string
  dashed?: boolean
}

export default function Chart({ title, legend, empty, note, children }: {
  title: string
  legend?: LegendItem[]
  empty: boolean
  note?: string
  children: ReactElement
}) {
  const { t } = useT()
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-slate-900 p-4">
      <h2 className="font-semibold">{title}</h2>
      {!empty && legend && legend.length > 1 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
          {legend.map((l) => (
            <li key={l.label} className="flex items-center gap-1.5">
              <span
                className="inline-block h-0 w-3.5 border-t-2"
                style={{ borderColor: l.color, borderStyle: l.dashed ? 'dashed' : 'solid' }}
              />
              {l.label}
            </li>
          ))}
        </ul>
      )}
      {empty ? (
        <p className="py-8 text-center text-sm text-slate-500">{t('stats.empty')}</p>
      ) : (
        <div className="h-52">
          <ResponsiveContainer>{children}</ResponsiveContainer>
        </div>
      )}
      {!empty && note && <p className="text-xs text-slate-400">{note}</p>}
    </section>
  )
}
