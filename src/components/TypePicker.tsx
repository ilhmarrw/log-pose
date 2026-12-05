import { useT } from '../i18n/useT'
import { TYPES, type Category, type SessionType } from '../lib/types'

interface Props {
  value: SessionType | ''
  onChange: (type: SessionType) => void
}

export default function TypePicker({ value, onChange }: Props) {
  const { t } = useT()
  return (
    <div className="flex flex-col gap-3">
      {(Object.entries(TYPES) as [Category, readonly SessionType[]][]).map(([cat, types]) => (
        <div key={cat}>
          <p className="mb-1 text-xs uppercase tracking-wide text-slate-500">{t(`cat.${cat}`)}</p>
          <div className="flex flex-wrap gap-2">
            {types.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={value === type}
                onClick={() => onChange(type)}
                className={`rounded-full px-3 py-1.5 text-sm ${
                  value === type ? 'bg-sky-500 font-semibold text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {t(`type.${type}`)}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
