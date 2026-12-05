import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import ScaleInput from '../components/ScaleInput'
import TypePicker from '../components/TypePicker'
import { db } from '../db/db'
import { ValidationError, deleteSession, saveSession } from '../db/repo'
import type { Key } from '../i18n/dict'
import { useT } from '../i18n/useT'
import { localDate } from '../lib/dates'
import { formatPace, paceSecPerKm, parseDuration } from '../lib/pace'
import { isRun, needsPain, needsRpe, type Status } from '../lib/types'
import { isISODate, type Errors } from '../lib/validate'
import { emptyForm, fromSession, toDraft, type FormState } from './logForm'

const input =
  'w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-base text-slate-100 outline-none focus:border-sky-400'

function Field({ label, error, required, hint, children }: {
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

const STATUSES: Status[] = ['done', 'modified', 'skipped']

export default function LogSheet() {
  const { t } = useT()
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const today = localDate()

  const [form, setForm] = useState<FormState | null>(() => {
    if (id) return null
    const date = params.get('date')
    return emptyForm(isISODate(date) ? date : today, params.get('type'))
  })
  const [notFound, setNotFound] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [savedNew, setSavedNew] = useState(false)

  useEffect(() => {
    if (!id) return
    db.sessions.get(id).then((s) => {
      if (s && s.deleted_at == null) setForm(fromSession(s))
      else setNotFound(true)
    })
  }, [id])

  // Opened from a direct link there is no history to go back to.
  const close = () => (location.key !== 'default' ? navigate(-1) : navigate('/', { replace: true }))

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) =>
    setForm((f) => (f ? { ...f, [field]: value } : f))

  async function save() {
    if (!form) return
    const { draft, errors: parseErrors } = toDraft(form)
    if (!draft) return setErrors(parseErrors)
    setSaving(true)
    try {
      await saveSession(draft, id)
      setErrors({})
      if (id) close()
      else setSavedNew(true)
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.errors)
      else throw e
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!id || !confirm(t('form.confirm_delete'))) return
    await deleteSession(id)
    close()
  }

  const header = (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur">
      <h1 className="text-lg font-semibold">{t(id ? 'form.title_edit' : 'form.title_new')}</h1>
      <button type="button" onClick={close} aria-label={t('common.close')} className="p-1 text-2xl leading-none text-slate-400">
        ×
      </button>
    </header>
  )

  const shell = (body: ReactNode) => (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900 pb-[env(safe-area-inset-bottom)]">
      {header}
      <div className="mx-auto max-w-lg px-4 py-4">{body}</div>
    </div>
  )

  if (notFound) return shell(<p className="text-slate-400">{t('form.not_found')}</p>)
  if (!form) return shell(<p className="text-slate-400">{t('common.loading')}</p>)

  if (savedNew) {
    return shell(
      <div className="flex flex-col gap-3 pt-8 text-center">
        <p className="text-xl font-semibold text-emerald-400">{t('form.saved')}</p>
        <button
          type="button"
          className="rounded-lg bg-sky-500 py-3 font-semibold text-slate-950"
          onClick={() => {
            setForm(emptyForm(form.date))
            setSavedNew(false)
          }}
        >
          {t('form.another')}
        </button>
        <button type="button" className="rounded-lg bg-slate-800 py-3" onClick={close}>
          {t('form.finish')}
        </button>
      </div>,
    )
  }

  const type = form.type
  const skipped = form.status === 'skipped'
  const run = type !== '' && isRun(type)
  const durationSec = parseDuration(form.duration)
  const km = Number(form.distance_km.replace(',', '.'))
  const pace = run && durationSec !== null && km > 0 ? paceSecPerKm(durationSec, km) : null

  return shell(
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      noValidate
    >
      <Field label={t('field.date')} error={errors.date} required>
        <input className={input} type="date" max={today} value={form.date} onChange={(e) => set('date', e.target.value)} />
      </Field>

      <Field label={t('field.type')} error={errors.type} required>
        <TypePicker value={type} onChange={(v) => set('type', v)} />
      </Field>

      {type !== '' && (
        <>
          <Field label={t('field.status')} error={errors.status} required>
            <div className="grid grid-cols-3 gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={form.status === s}
                  onClick={() => set('status', s)}
                  className={`rounded-lg py-2 text-sm ${form.status === s ? 'bg-sky-500 font-semibold text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                >
                  {t(`status.${s}`)}
                </button>
              ))}
            </div>
          </Field>

          {!skipped && (
            <>
              <Field label={t('field.duration_sec')} error={errors.duration_sec} required hint={t('form.duration_hint')}>
                <input className={input} placeholder="45:00" value={form.duration} onChange={(e) => set('duration', e.target.value)} />
              </Field>

              {run && (
                <Field label={t('field.distance_km')} error={errors.distance_km} required>
                  <input className={input} inputMode="decimal" placeholder="5,0" value={form.distance_km} onChange={(e) => set('distance_km', e.target.value)} />
                  {pace !== null && (
                    <span className="text-sm text-sky-300">
                      {t('field.pace')}: {formatPace(pace)}/km
                    </span>
                  )}
                </Field>
              )}

              <Field label={t('field.rpe')} error={errors.rpe} required={needsRpe(type)}>
                <ScaleInput min={1} max={10} value={form.rpe} onChange={(v) => set('rpe', v)} label={t('field.rpe')} />
              </Field>

              <Field label={t('field.knee_pain')} error={errors.knee_pain} required={needsPain(type)}>
                <ScaleInput min={0} max={10} value={form.knee_pain} onChange={(v) => set('knee_pain', v)} label={t('field.knee_pain')} />
              </Field>

              <Field label={t('field.calf_pain')} error={errors.calf_pain} required={needsPain(type)}>
                <ScaleInput min={0} max={10} value={form.calf_pain} onChange={(v) => set('calf_pain', v)} label={t('field.calf_pain')} />
              </Field>

              {type === 'jump_rope' && (
                <Field label={t('field.rounds')} error={errors.rounds}>
                  <input className={input} inputMode="numeric" value={form.rounds} onChange={(e) => set('rounds', e.target.value)} />
                </Field>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Field label={t('field.avg_hr')} error={errors.avg_hr}>
                  <input className={input} inputMode="numeric" value={form.avg_hr} onChange={(e) => set('avg_hr', e.target.value)} />
                </Field>
                {run && (
                  <Field label={t('field.cadence')} error={errors.cadence}>
                    <input className={input} inputMode="numeric" value={form.cadence} onChange={(e) => set('cadence', e.target.value)} />
                  </Field>
                )}
              </div>

              {run && (
                <Field label={t('field.elevation_m')} error={errors.elevation_m}>
                  <input className={input} inputMode="decimal" value={form.elevation_m} onChange={(e) => set('elevation_m', e.target.value)} />
                </Field>
              )}
            </>
          )}

          <Field label={t('field.notes')} error={errors.notes} hint={skipped ? t('form.skipped_hint') : undefined}>
            <textarea className={`${input} min-h-24`} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </>
      )}

      <div className="flex gap-3 pb-4">
        {id && (
          <button type="button" onClick={remove} className="rounded-lg bg-red-950 px-4 py-3 text-red-300">
            {t('common.delete')}
          </button>
        )}
        <button type="submit" disabled={saving || type === ''} className="flex-1 rounded-lg bg-sky-500 py-3 font-semibold text-slate-950 disabled:opacity-50">
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>,
  )
}
