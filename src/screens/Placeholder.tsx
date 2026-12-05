import type { Key } from '../i18n/dict'
import { useT } from '../i18n/useT'

/** Stand-in for a tab until its real screen lands (Steps 10–12). */
export default function Placeholder({ title }: { title: Key }) {
  const { t } = useT()
  return (
    <main className="mx-auto max-w-lg px-4 pt-6">
      <h1 className="text-2xl font-semibold">{t(title)}</h1>
      <p className="mt-2 text-slate-400">{t('common.soon')}</p>
    </main>
  )
}
