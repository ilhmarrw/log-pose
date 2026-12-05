import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dict, format, type Key, type Lang, type Params } from './dict'
import { LangContext } from './useT'

const STORAGE_KEY = 'lang'

function readLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'id'
  } catch {
    return 'id'
  }
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // private mode: the choice just isn't remembered
    }
  }, [])

  const t = useCallback((key: Key, params?: Params) => format(dict[lang][key], params), [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}
