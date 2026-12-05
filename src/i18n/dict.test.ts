import { describe, expect, it } from 'vitest'
import { TYPES } from '../lib/types'
import { dict, format, type Key } from './dict'

describe('dict', () => {
  it('has the same keys in both languages, none empty', () => {
    expect(Object.keys(dict.en).sort()).toEqual(Object.keys(dict.id).sort())
    for (const lang of ['id', 'en'] as const) {
      for (const [k, v] of Object.entries(dict[lang])) expect(v.trim(), `${lang} ${k}`).not.toBe('')
    }
  })

  it('labels every category, type and validation error', () => {
    const keys = new Set<string>(Object.keys(dict.id))
    for (const [cat, types] of Object.entries(TYPES)) {
      expect(keys.has(`cat.${cat}`), `cat.${cat}`).toBe(true)
      for (const t of types) expect(keys.has(`type.${t}`), `type.${t}`).toBe(true)
    }
    for (const e of ['required', 'range', 'integer', 'not_allowed', 'invalid']) {
      expect(keys.has(`err.${e}`), `err.${e}`).toBe(true)
    }
  })

  it('keeps placeholders consistent between languages', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const k of Object.keys(dict.id) as Key[]) expect(vars(dict.en[k]), k).toEqual(vars(dict.id[k]))
  })
})

describe('format', () => {
  it('fills placeholders and leaves unknown ones visible', () => {
    expect(format('Kode dikirim ke {email}', { email: 'a@b.c' })).toBe('Kode dikirim ke a@b.c')
    expect(format('{n} sesi', { n: 3 })).toBe('3 sesi')
    expect(format('{missing}', {})).toBe('{missing}')
    expect(format('plain')).toBe('plain')
  })
})
