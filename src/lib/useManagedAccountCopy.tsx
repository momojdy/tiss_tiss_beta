import { walletAccountText } from './walletAccountText';
import { profileExtraText } from './profileExtraText';
import { vendorAccountText } from './vendorAccountText';
import { accountText, hasAccountText } from './accountText';
import React, { createContext, useContext, useEffect, useState } from 'react';
import accountSurfaceRegistry from '../content/accountSurfaceCopy.json';
import { AppState } from 'react-native';
import { fetchPublishedWantissContent, type PublishedContentRecord } from './wantissCms';
import { useWantissLanguage } from './wantissLanguage';

const PUBLISHED_PREFIX = 'dictionary.account.';
type Documents = Map<string, Record<string, unknown>>;
const EMPTY: Documents = new Map();
const AccountCopyContext = createContext<{ english: Documents; localized: Documents }>({ english: EMPTY, localized: EMPTY });

function read(records: PublishedContentRecord[], locale: string) {
  const sources: Documents = new Map();
  for (const row of [...records].sort((a, b) => a.version - b.version)) {
    if (row.locale === locale && row.content_key.startsWith(PUBLISHED_PREFIX)) sources.set(row.content_key, row.payload);
  }
  return sources;
}

function mergeChinese(stored: Documents, reference: Documents) {
  const localized = new Map(reference);
  for (const [key, payload] of stored) {
    const values = Object.fromEntries(Object.entries(payload ?? {}).filter(([, value]) => usable(value)));
    localized.set(key, { ...reference.get(key), ...values });
  }
  return localized;
}

export function ManagedAccountCopyProvider({ children }: { children: React.ReactNode }) {
  const { locale } = useWantissLanguage();
  const [snapshot, setSnapshot] = useState<{ locale: string; english: Documents; localized: Documents } | null>(null);
  useEffect(() => {
    let active = true;
    let pending: AbortController | undefined;
    const refresh = () => {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      const load = (language: string) => fetchPublishedWantissContent(language, controller.signal)
        .then(response => read(response.content, language)).catch(() => EMPTY);
      // Account copy drafts use the CMS storage locale. Keep existing script-tagged content as a fallback.
      const loadLocalized = () => {
        if (locale === 'en') return Promise.resolve(EMPTY);
        if (locale !== 'zh-Hans') return load(locale);
        return Promise.all([load('zh-CN'), load(locale)]).then(([stored, reference]) => mergeChinese(stored, reference));
      };
      void Promise.all([load('en'), loadLocalized()]).then(([english, localized]) => {
        if (active && !controller.signal.aborted) setSnapshot({ locale, english, localized });
      });
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { active = false; subscription.remove(); pending?.abort(); };
  }, [locale]);

  return <AccountCopyContext.Provider value={{
    english: snapshot?.english ?? EMPTY,
    localized: snapshot?.locale === locale ? snapshot.localized : EMPTY,
  }}>{children}</AccountCopyContext.Provider>;
}

function usable(raw: unknown) {
  return typeof raw === 'string' && raw.trim() && raw.length <= 300 ? raw : undefined;
}

export function useAccountText() {
  const { locale, t } = useWantissLanguage();
  return (source: string) => {
    const local = accountText(locale, source);
    return local === source ? t(source) : local;
  };
}

export function useManagedAccountCopy(key: string) {
  const { english, localized } = useContext(AccountCopyContext);
  const { locale, t: main } = useWantissLanguage();
  const t = useAccountText();
  return (field: string, fallback: string) => {
    const published = usable(localized.get(key)?.[field]);
    if (published) return published;
    const original = usable(english.get(key)?.[field]);
    if (locale === 'en') return original ?? fallback;
    if (key.startsWith('dictionary.account.vendor.businessspace')) {
      const translated = vendorAccountText(locale,fallback);
      return translated !== fallback ? translated : main(fallback);
    }
    if (!hasAccountText(key)) {
      if (fieldsByScreen.get(key)?.get(fallback) !== field) return original ?? main(fallback);
      const translated = key.startsWith('dictionary.account.wallet.')
        ? walletAccountText(locale, fallback)
        : profileExtraText(key, locale, fallback);
      return translated !== fallback ? translated : main(fallback);
    }
    const local = t(fallback);
    return local !== fallback || fieldsByScreen.get(key)?.get(fallback) !== field ? local : t(original ?? fallback);
  };
}

/** Resolve registered presentation labels without translating or changing model IDs. */
const fieldsByScreen = new Map(accountSurfaceRegistry.map(screen => [screen.key, new Map(screen.fields.map(field => [field.fallback, field.id]))]));
export function useManagedScreenText(key: string) {
  const copy = useManagedAccountCopy(key);
  return (fallback: string): string => {
    const id = fieldsByScreen.get(key)?.get(fallback);
    return id ? copy(id, fallback) : fallback;
  };
}
