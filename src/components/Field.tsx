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
      <span className="text-sepia">
        {label}
        {required ? <span className="text-seal"> *</span> : <span className="italic"> · {t('common.optional')}</span>}
      </span>
      {children}
      {hint && !error && <span className="text-sm italic text-sepia">{hint}</span>}
      {error && <span className="text-sm text-seal">{t(error as Key)}</span>}
    </div>
  )
}
