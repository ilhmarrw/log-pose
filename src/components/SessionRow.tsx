import { Link } from 'react-router'
import { useT } from '../i18n/useT'
import { sessionFacts } from '../lib/pace'
import type { Session } from '../lib/types'

export default function SessionRow({ session: s, showDate }: { session: Session; showDate?: string }) {
  const { t } = useT()
  const skipped = s.status === 'skipped'
  const facts = sessionFacts(s)

  return (
    <Link to={`/log/${s.id}`} className="flex flex-col gap-0.5 rounded-lg bg-slate-800/60 px-3 py-2.5 active:bg-slate-800">
      <div className="flex items-center gap-2">
        {showDate && <span className="text-xs text-slate-500">{showDate}</span>}
        <span className={`font-medium ${skipped ? 'text-slate-500 line-through' : ''}`}>{t(`type.${s.type}`)}</span>
        {s.status !== 'done' && (
          <span className={`rounded px-1.5 text-xs ${skipped ? 'bg-slate-700 text-slate-400' : 'bg-amber-900 text-amber-300'}`}>
            {t(`status.${s.status}`)}
          </span>
        )}
      </div>
      {facts.length > 0 && <p className="text-sm text-slate-400">{facts.join(' · ')}</p>}
      {s.notes && <p className="truncate text-xs text-slate-500">{s.notes}</p>}
    </Link>
  )
}
