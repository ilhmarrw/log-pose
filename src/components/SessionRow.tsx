import { Link } from 'react-router'
import { useT } from '../i18n/useT'
import { sessionFacts } from '../lib/pace'
import type { Session } from '../lib/types'

/** One logbook line: type, dotted leader to the headline fact, the remaining facts and notes underneath. */
export default function SessionRow({ session: s, showDate }: { session: Session; showDate?: string }) {
  const { t } = useT()
  const [first, ...rest] = sessionFacts(s)

  return (
    <Link to={`/log/${s.id}`} className="block border-b border-ink/20 py-2 active:bg-ink/5">
      {showDate && <span className="block text-sm italic text-sepia">{showDate}</span>}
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
}
