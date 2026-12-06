import { useState, type FormEvent } from 'react'
import AnchorIcon from '../components/AnchorIcon'
import { useT } from '../i18n/useT'
import { supabase } from '../sync/supabase'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Supabase lets the project choose a 6–8 digit code.
const CODE = /^\d{6,8}$/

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
    <div className="paper min-h-dvh font-log text-ink">
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
        <header className="flex flex-col items-center gap-3 text-center">
          <img src="/logo.svg" alt="" className="size-20" />
          <h1 className="text-5xl leading-tight">{t('app.name')}</h1>
          <p className="italic text-sepia">{t('auth.tagline')}</p>
          <div aria-hidden className="text-faded">✦ ─────── <AnchorIcon /> ─────── ✦</div>
        </header>

        {sentTo === null ? (
          <form onSubmit={sendCode} className="flex flex-col gap-3" noValidate>
            <label className="flex flex-col gap-1.5 text-sepia">
              {t('auth.email')}
              <input
                className="field"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                required
              />
            </label>
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? t('auth.sending') : t('auth.send_code')}
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-3" noValidate>
            <p className="italic text-sepia">{t('auth.code_sent', { email: sentTo })}</p>
            <label className="flex flex-col gap-1.5 text-sepia">
              {t('auth.code')}
              <input
                className="field tracking-[0.4em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                disabled={busy}
                autoFocus
              />
            </label>
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? t('auth.verifying') : t('auth.verify')}
            </button>
            <button
              type="button"
              className="text-sepia underline"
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
          <p role="alert" className="rounded-md border border-seal/50 px-3 py-2 text-seal">
            {error}
          </p>
        )}
      </main>
    </div>
  )
}
