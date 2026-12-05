import { useState, type FormEvent } from 'react'
import { useT } from '../i18n/useT'
import { supabase } from '../sync/supabase'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Supabase lets the project choose a 6–8 digit code.
const CODE = /^\d{6,8}$/

const input =
  'w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-3 text-base text-slate-100 outline-none focus:border-sky-400'
const button =
  'w-full rounded-lg bg-sky-500 px-3 py-3 font-semibold text-slate-950 disabled:opacity-50'

export default function Login() {
  const { t } = useT()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    const address = email.trim().toLowerCase()
    if (!EMAIL.test(address)) return setError(t('auth.bad_email'))
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({ email: address })
    setBusy(false)
    if (error) return setError(error.message)
    setSentTo(address)
    setCode('')
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!sentTo) return
    const token = code.trim()
    if (!CODE.test(token)) return setError(t('auth.bad_code'))
    setBusy(true)
    setError(null)
    // On success onAuthStateChange swaps this screen for the app.
    const { error } = await supabase.auth.verifyOtp({ email: sentTo, token, type: 'email' })
    setBusy(false)
    if (error) setError(error.message)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
      <header className="flex flex-col items-center gap-3 text-center">
        <img src="/logo.svg" alt="" className="size-20" />
        <h1 className="text-2xl font-semibold">{t('app.name')}</h1>
        <p className="text-sm text-slate-400">{t('auth.tagline')}</p>
      </header>

      {sentTo === null ? (
        <form onSubmit={sendCode} className="flex flex-col gap-3" noValidate>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            {t('auth.email')}
            <input
              className={input}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              required
            />
          </label>
          <button className={button} disabled={busy}>
            {busy ? t('auth.sending') : t('auth.send_code')}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-3" noValidate>
          <p className="text-sm text-slate-300">{t('auth.code_sent', { email: sentTo })}</p>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            {t('auth.code')}
            <input
              className={`${input} tracking-[0.4em]`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              disabled={busy}
              autoFocus
            />
          </label>
          <button className={button} disabled={busy}>
            {busy ? t('auth.verifying') : t('auth.verify')}
          </button>
          <button
            type="button"
            className="text-sm text-slate-400 underline"
            onClick={() => {
              setSentTo(null)
              setError(null)
            }}
            disabled={busy}
          >
            {t('auth.change_email')}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </main>
  )
}
