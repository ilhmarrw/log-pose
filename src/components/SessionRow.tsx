import { Link } from 'react-router'
import { useT } from '../i18n/useT'
import { formatDuration, formatPace, paceSecPerKm } from '../lib/pace'
import { isRun, type Session } from '../lib/types'

const fmtKm = (km: number) => (Number.isInteger(km) ? String(km) : km.toFixed(1))

export default function SessionRow({ session: s, showDate }: { session: Session; showDate?: string }) {
  const { t } = useT()
  const skipped = s.status === 'skipped'
  const pace = isRun(s.type) && s.duration_sec && s.distance_km ? paceSecPerKm(s.duration_sec, s.distance_km) : null

  const facts = [
    s.duration_sec !== undefined && formatDuration(s.duration_sec),
    s.distance_km !== undefined && `${fmtKm(s.distance_km)} km`,
    pace !== null && `${formatPace(pace)}/km`,
    s.rpe !== undefined && `RPE ${s.rpe}`,
    s.knee_pain !== undefined && `K ${s.knee_pain}`,
    s.calf_pain !== undefined && `C ${s.calf_pain}`,
  ].filter(Boolean)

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
