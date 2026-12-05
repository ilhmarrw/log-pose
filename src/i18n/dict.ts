const id = {
  'app.name': 'Log Pose',
  'common.loading': 'Memuat…',
  'common.soon': 'Segera hadir',

  'nav.today': 'Hari Ini',
  'nav.history': 'Riwayat',
  'nav.stats': 'Statistik',
  'nav.settings': 'Pengaturan',

  'auth.tagline': 'Catatan latihanmu, satu arah ke tujuan.',
  'auth.email': 'Email',
  'auth.send_code': 'Kirim kode',
  'auth.sending': 'Mengirim…',
  'auth.code_sent': 'Kode dikirim ke {email}',
  'auth.code': 'Kode dari email',
  'auth.verify': 'Masuk',
  'auth.verifying': 'Memeriksa…',
  'auth.change_email': 'Ganti email',
  'auth.bad_email': 'Email tidak valid',
  'auth.bad_code': 'Kode harus 6–8 angka',

  'err.required': 'Wajib diisi',
  'err.range': 'Di luar batas',
  'err.integer': 'Harus bilangan bulat',
  'err.not_allowed': 'Tidak berlaku untuk tipe ini',
  'err.invalid': 'Tidak valid',

  'cat.run': 'Lari',
  'cat.strength': 'Strength',
  'cat.cardio': 'Kardio',
  'cat.recovery': 'Recovery',
  'cat.other': 'Lainnya',

  'type.easy': 'Easy Run',
  'type.tempo': 'Tempo Run',
  'type.interval': 'Interval',
  'type.long': 'Long Run',
  'type.recovery_run': 'Recovery Run',
  'type.push': 'Push',
  'type.pull': 'Pull',
  'type.legs': 'Leg Day',
  'type.stability': 'Leg Stability',
  'type.jump_rope': 'Jump Rope',
  'type.other_cardio': 'Kardio lain',
  'type.mobility': 'Mobility',
  'type.walk': 'Jalan santai',
  'type.stretching': 'Stretching',
  'type.other': 'Lainnya',
}

export type Key = keyof typeof id
export type Lang = 'id' | 'en'

const en: Record<Key, string> = {
  'app.name': 'Log Pose',
  'common.loading': 'Loading…',
  'common.soon': 'Coming soon',

  'nav.today': 'Today',
  'nav.history': 'History',
  'nav.stats': 'Stats',
  'nav.settings': 'Settings',

  'auth.tagline': 'Your training log, one heading to your goal.',
  'auth.email': 'Email',
  'auth.send_code': 'Send code',
  'auth.sending': 'Sending…',
  'auth.code_sent': 'Code sent to {email}',
  'auth.code': 'Code from the email',
  'auth.verify': 'Sign in',
  'auth.verifying': 'Checking…',
  'auth.change_email': 'Use another email',
  'auth.bad_email': 'Invalid email',
  'auth.bad_code': 'The code is 6–8 digits',

  'err.required': 'Required',
  'err.range': 'Out of range',
  'err.integer': 'Must be a whole number',
  'err.not_allowed': 'Not used for this type',
  'err.invalid': 'Invalid',

  'cat.run': 'Run',
  'cat.strength': 'Strength',
  'cat.cardio': 'Cardio',
  'cat.recovery': 'Recovery',
  'cat.other': 'Other',

  'type.easy': 'Easy Run',
  'type.tempo': 'Tempo Run',
  'type.interval': 'Interval',
  'type.long': 'Long Run',
  'type.recovery_run': 'Recovery Run',
  'type.push': 'Push',
  'type.pull': 'Pull',
  'type.legs': 'Leg Day',
  'type.stability': 'Leg Stability',
  'type.jump_rope': 'Jump Rope',
  'type.other_cardio': 'Other cardio',
  'type.mobility': 'Mobility',
  'type.walk': 'Walk',
  'type.stretching': 'Stretching',
  'type.other': 'Other',
}

export const dict: Record<Lang, Record<Key, string>> = { id, en }

export type Params = Record<string, string | number>

/** Replaces `{name}` with params.name; unknown placeholders stay visible so a missing param is noticed. */
export function format(template: string, params?: Params): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m))
}
