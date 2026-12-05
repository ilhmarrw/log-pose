import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import Field from '../components/Field'
import { db } from '../db/db'
import { clearLocal, pendingCount, saveGoal, ValidationError } from '../db/repo'
import { useData } from '../hooks/useData'
import type { Key, Lang } from '../i18n/dict'
import { useT } from '../i18n/useT'
import { goalForDate } from '../lib/analytics'
import { localDate } from '../lib/dates'
import { TYPES, type Goal } from '../lib/types'
import type { Errors } from '../lib/validate'
import { exportJson, ImportError, importJson } from '../sync/backup'
import { sync } from '../sync/sync'
import { supabase, supabaseRemote } from '../sync/supabase'
import { emptyGoalForm, fromGoal, toGoalDraft, type GoalFormState } from './goalForm'
import { LOCALE } from './summary'

const input =
  'w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-base text-slate-100 outline-none focus:border-sky-400'
const button = 'rounded-lg bg-slate-800 px-4 py-2.5 font-medium active:bg-slate-700 disabled:opacity-50'
const primary = 'rounded-lg bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 disabled:opacity-50'

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-slate-800/50 p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Language() {
  const { t, lang, setLang } = useT()
  const langs: [Lang, string][] = [['id', 'Indonesia'], ['en', 'English']]
  return (
    <Section title={t('settings.language')}>
      <div className="flex gap-2">
        {langs.map(([l, label]) => (
          <button key={l} type="button" aria-pressed={l === lang} onClick={() => setLang(l)}
            className={`flex-1 rounded-lg py-2.5 ${l === lang ? 'bg-sky-500 font-semibold text-slate-950' : 'bg-slate-800'}`}>
            {label}
          </button>
        ))}
      </div>
    </Section>
  )
}

function GoalEditor({ goals }: { goals: Goal[] }) {
  const { t, lang } = useT()
  const today = localDate()
  const [form, setForm] = useState<GoalFormState>(() => {
    const current = goalForDate(goals, today)
    return current ? fromGoal(current, today) : emptyGoalForm(today)
  })
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const set = <K extends keyof GoalFormState>(field: K, value: GoalFormState[K]) => {
    setSaved(false)
    setForm((f) => ({ ...f, [field]: value }))
  }
  const existing = goals.find((g) => g.effective_from === form.effective_from)
  const weekday = new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short', timeZone: 'UTC' })

  async function save() {
    const { draft, errors: parseErrors } = toGoalDraft(form)
    if (!draft) return setErrors(parseErrors)
    setSaving(true)
    try {
      await saveGoal(draft, existing?.id)
      setErrors({})
      setSaved(true)
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.errors)
      else throw e
    } finally {
      setSaving(false)
    }
  }

  const num = (field: 'runs_per_week' | 'km_per_week' | 'sessions_per_week' | 'big_goal_km', required: boolean) => (
    <Field label={t(`goal.${field}`)} error={errors[field]} required={required}>
      <input className={input} inputMode="decimal" value={form[field]} onChange={(e) => set(field, e.target.value)} />
    </Field>
  )

  return (
    <Section title={t('settings.goal')}>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!saving) void save() }}>
        <Field label={t('goal.effective_from')} error={errors.effective_from} required
          hint={t(existing ? 'goal.updates_existing' : 'goal.new_version')}>
          <input type="date" className={input} value={form.effective_from} onChange={(e) => set('effective_from', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {num('runs_per_week', true)}
          {num('km_per_week', true)}
        </div>
        {num('sessions_per_week', true)}
        <Field label={t('goal.run_days')} error={errors.run_days}>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, i) => {
              const on = form.run_days.includes(i)
              return (
                <button key={i} type="button" aria-pressed={on}
                  onClick={() => set('run_days', on ? form.run_days.filter((d) => d !== i) : [...form.run_days, i])}
                  className={`rounded-lg py-2 text-sm ${on ? 'bg-sky-500 font-semibold text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                  {/* 2026-11-30 is a Monday, matching Mon=0 */}
                  {weekday.format(new Date(Date.UTC(2026, 10, 30 + i)))}
                </button>
              )
            })}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {num('big_goal_km', false)}
          <Field label={t('goal.big_goal_deadline')} error={errors.big_goal_deadline}>
            <input type="date" className={input} value={form.big_goal_deadline} onChange={(e) => set('big_goal_deadline', e.target.value)} />
          </Field>
        </div>
        <Field label={t('goal.zones')} hint={t('goal.zones_hint')} error={errors.zones}>
          <div className="flex flex-col gap-2">
            {TYPES.run.map((r) => (
              <div key={r} className="flex flex-col gap-1">
                <div className="grid grid-cols-[7rem_1fr_1fr] items-center gap-2">
                  <span className="text-sm text-slate-400">{t(`type.${r}`)}</span>
                  {(['min', 'max'] as const).map((side) => (
                    <input key={side} className={input} inputMode="numeric" placeholder={side === 'min' ? '8:30' : '9:30'}
                      aria-label={`${t(`type.${r}`)} ${side}`} value={form.zones[r][side]}
                      onChange={(e) => set('zones', { ...form.zones, [r]: { ...form.zones[r], [side]: e.target.value } })} />
                  ))}
                </div>
                {errors[`zone_${r}`] && <span className="text-xs text-red-400">{t(errors[`zone_${r}`] as Key)}</span>}
              </div>
            ))}
          </div>
        </Field>
        <button type="submit" disabled={saving} className={primary}>
          {saving ? t('common.saving') : saved ? t('form.saved') : t('common.save')}
        </button>
      </form>
    </Section>
  )
}

function SyncStatus() {
  const { t, lang } = useT()
  const lastSync = useLiveQuery(() => db.meta.get('lastSync'))
  const pending = useLiveQuery(pendingCount)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<string>()

  async function run() {
    setBusy(true)
    setResult(undefined)
    try {
      await sync(supabaseRemote)
      setResult(t('sync.done'))
    } catch (e) {
      setResult(t('sync.failed', { msg: message(e) }))
    } finally {
      setBusy(false)
    }
  }

  const last = lastSync?.value
    ? new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(String(lastSync.value)))
    : t('sync.never')
  return (
    <Section title={t('settings.sync')}>
      <p className="text-sm text-slate-400">{t('sync.last', { time: last })}</p>
      <p className="text-sm text-slate-400">{t('sync.pending', { n: pending ?? 0 })}</p>
      <button type="button" disabled={busy} onClick={run} className={button}>
        {busy ? t('sync.running') : t('sync.now')}
      </button>
      {result && <p className="text-sm text-slate-300">{result}</p>}
    </Section>
  )
}

function Backup() {
  const { t } = useT()
  const [result, setResult] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function download() {
    const blob = new Blob([await exportJson()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `log-pose-${localDate()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  async function upload(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const r = await importJson(await file.text())
      setResult(t('backup.result', { imported: r.imported, skipped: r.skipped }))
    } catch (e) {
      if (e instanceof ImportError) setResult(t('backup.failed', { msg: e.message }))
      else throw e
    } finally {
      input.value = '' // so picking the same file again still fires change
      setBusy(false)
    }
  }

  return (
    <Section title={t('settings.backup')}>
      <div className="flex gap-2">
        <button type="button" onClick={download} className={`${button} flex-1`}>{t('backup.export')}</button>
        <label className={`${button} flex-1 cursor-pointer text-center ${busy ? 'pointer-events-none opacity-50' : ''}`}>
          {t('backup.import')}
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => upload(e.currentTarget)} />
        </label>
      </div>
      {result && <p className="text-sm text-slate-300">{result}</p>}
    </Section>
  )
}

function Account() {
  const { t } = useT()
  const [error, setError] = useState<string>()

  async function logout() {
    const pending = await pendingCount()
    if (pending > 0 && !confirm(t('auth.confirm_logout', { n: pending }))) return
    const { error: e } = await supabase.auth.signOut()
    if (e) return setError(t('auth.logout_failed', { msg: e.message }))
    // ponytail: a sync already in flight can still write rows after this clear; fine for one user, add an abort if it bites.
    await clearLocal()
  }

  return (
    <Section title={t('settings.account')}>
      <button type="button" onClick={logout} className={`${button} text-red-300`}>{t('auth.logout')}</button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </Section>
  )
}

export default function Settings() {
  const { t } = useT()
  const data = useData()
  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 pt-6 pb-6">
      <h1 className="text-2xl font-semibold">{t('nav.settings')}</h1>
      <Language />
      {data ? <GoalEditor goals={data.goals} /> : <p className="text-slate-400">{t('common.loading')}</p>}
      <SyncStatus />
      <Backup />
      <Account />
    </main>
  )
}
