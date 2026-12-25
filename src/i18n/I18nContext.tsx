import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { translateKey, type AppLang } from './translations';

const LANG_STORAGE_KEY = 'tevzavi_lang_v1';

function detectInitialLang(): AppLang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ru' || saved === 'ka') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    const nav = navigator.language.toLowerCase();
    if (nav.startsWith('ka')) return 'ka';
    if (nav.startsWith('ru')) return 'ru';
  }
  return 'en';
}

let moduleCurrentLang: AppLang = detectInitialLang();

export function getCurrentLang(): AppLang {
  return moduleCurrentLang;
}

interface I18nContextValue {
  lang: AppLang;
  setLang: (next: AppLang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: moduleCurrentLang,
  setLang: () => {},
  t: (key, vars) => translateKey(moduleCurrentLang, key, vars),
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(() => detectInitialLang());

  const setLang = useCallback((next: AppLang) => {
    moduleCurrentLang = next;
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translateKey(lang, key, vars),
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
