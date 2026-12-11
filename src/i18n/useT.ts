import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dict, type DictKey, type Lang } from './dict.ts'

export const useLang = create<{ lang: Lang; setLang: (l: Lang) => void }>()(
  persist((set) => ({ lang: 'vi', setLang: (lang) => set({ lang }) }), { name: 'roboops-lang' }),
)

export function translate(lang: Lang, key: DictKey): string {
  return dict[lang][key] ?? dict.en[key] ?? key
}

export function useT() {
  const lang = useLang((s) => s.lang)
  return (key: DictKey) => translate(lang, key)
}
