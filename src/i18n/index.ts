import { useCallback } from 'react';
import { useSession, type Lang } from '@/state/session';
import { en, type Dictionary } from './en';

/** Add more languages here (e.g. `ml`) when needed. */
const dictionaries: Record<Lang, Dictionary> = { en };

/** Dot-paths to string leaves, e.g. "home.liveNow". */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends readonly string[]
      ? never
      : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TKey = Leaves<Dictionary>;
export type TVars = Record<string, string | number>;

function lookup(dict: Dictionary, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], dict);
}

export function translate(lang: Lang, key: TKey, vars?: TVars): string {
  const raw = lookup(dictionaries[lang], key) ?? lookup(en, key);
  const str = typeof raw === 'string' ? raw : key;
  return vars ? str.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : str;
}

/** `const { t, lang, dict } = useT();  t('home.liveNow')` */
export function useT() {
  const { lang } = useSession();
  const t = useCallback((key: TKey, vars?: TVars) => translate(lang, key, vars), [lang]);
  return { t, lang, dict: dictionaries[lang] };
}
