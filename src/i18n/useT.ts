import { createContext, useContext } from 'react'
import type { Key, Lang, Params } from './dict'

export interface LangContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: Key, params?: Params) => string
}

export const LangContext = createContext<LangContextValue | null>(null)

export function useT(): LangContextValue {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useT must be used inside LangProvider')
  return ctx
}
