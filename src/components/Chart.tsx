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
    <section className="flex flex-col gap-2 rounded-lg border border-faded p-4">
      <h2 className="text-xl">{title}</h2>
      {!empty && legend && legend.length > 1 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-sepia">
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
        <p className="py-8 text-center italic text-sepia">{t('stats.empty')}</p>
      ) : (
        <div className="h-52">
          <ResponsiveContainer>{children}</ResponsiveContainer>
        </div>
      )}
      {!empty && note && <p className="text-sm italic text-seal">{note}</p>}
    </section>
  )
}
