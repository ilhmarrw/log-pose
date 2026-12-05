const id = {
  'app.name': 'Log Pose',
  'common.loading': 'Memuat…',
  'common.soon': 'Segera hadir',

  'common.save': 'Simpan',
  'common.saving': 'Menyimpan…',
  'common.close': 'Tutup',
  'common.delete': 'Hapus',
  'common.optional': 'opsional',

  'form.title_new': 'Log latihan',
  'form.title_edit': 'Edit sesi',
  'form.saved': 'Tersimpan ✓',
  'form.another': '+ Sesi lain hari ini',
  'form.finish': 'Selesai',
  'form.confirm_delete': 'Hapus sesi ini?',
  'form.not_found': 'Sesi tidak ditemukan',
  'form.duration_hint': 'mm:ss atau h:mm:ss',
  'form.skipped_hint': 'Cukup tulis alasannya di catatan.',

  'field.date': 'Tanggal',
  'field.type': 'Tipe',
  'field.status': 'Status',
  'field.duration_sec': 'Durasi',
  'field.rpe': 'RPE',
  'field.knee_pain': 'Nyeri lutut',
  'field.calf_pain': 'Nyeri betis',
  'field.avg_hr': 'Avg HR',
  'field.distance_km': 'Jarak (km)',
  'field.cadence': 'Cadence (spm)',
  'field.elevation_m': 'Elevation (m)',
  'field.rounds': 'Ronde',
  'field.notes': 'Catatan',
  'field.pace': 'Pace',

  'status.done': 'Selesai',
  'status.modified': 'Diubah',
  'status.skipped': 'Dilewati',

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

  'common.save': 'Save',
  'common.saving': 'Saving…',
  'common.close': 'Close',
  'common.delete': 'Delete',
  'common.optional': 'optional',

  'form.title_new': 'Log training',
  'form.title_edit': 'Edit session',
  'form.saved': 'Saved ✓',
  'form.another': '+ Another session today',
  'form.finish': 'Done',
  'form.confirm_delete': 'Delete this session?',
  'form.not_found': 'Session not found',
  'form.duration_hint': 'mm:ss or h:mm:ss',
  'form.skipped_hint': 'Just note the reason.',

  'field.date': 'Date',
  'field.type': 'Type',
  'field.status': 'Status',
  'field.duration_sec': 'Duration',
  'field.rpe': 'RPE',
  'field.knee_pain': 'Knee pain',
  'field.calf_pain': 'Calf pain',
  'field.avg_hr': 'Avg HR',
  'field.distance_km': 'Distance (km)',
  'field.cadence': 'Cadence (spm)',
  'field.elevation_m': 'Elevation (m)',
  'field.rounds': 'Rounds',
  'field.notes': 'Notes',
  'field.pace': 'Pace',

  'status.done': 'Done',
  'status.modified': 'Modified',
  'status.skipped': 'Skipped',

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
