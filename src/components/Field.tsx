import type { ReactNode } from 'react'
import type { Key } from '../i18n/dict'
import { useT } from '../i18n/useT'

export default function Field({ label, error, required, hint, children }: {
  label: string
  error?: string
  required?: boolean
  hint?: string
  children: ReactNode
}) {
  const { t } = useT()
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-slate-300">
        {label}
        {required ? <span className="text-sky-400"> *</span> : <span className="text-slate-500"> · {t('common.optional')}</span>}
      </span>
      {children}
      {hint && !error && <span className="text-xs text-slate-500">{hint}</span>}
      {error && <span className="text-xs text-red-400">{t(error as Key)}</span>}
    </div>
  )
}
