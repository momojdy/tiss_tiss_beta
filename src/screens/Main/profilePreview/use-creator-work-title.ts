import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type WantissLocale } from '../../../lib/locales';
import { translateMain } from '../../../lib/mainLanguageCopy';
import { fetchPublishedWantissContent } from '../../../lib/wantissCms';

const source = '{nickname}’s work';
const key = 'dictionary.creator_center';

function validTitle(locale: WantissLocale, candidate: unknown): candidate is string {
  if (typeof candidate !== 'string' || candidate.length > 120 || candidate.split('{nickname}').length !== 2 ||
      /[{}]/.test(candidate.replace('{nickname}', ''))) return false;
  return locale !== 'ht' || (/\bkreyasyon\b/i.test(candidate) && !/\btravay\b/i.test(candidate));
}

export function useCreatorWorkTitle(locale: WantissLocale, nickname?: string) {
  const [stored, setStored] = useState<{ locale: WantissLocale; title: string }>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const cmsLocale = locale === 'zh-Hans' ? 'zh-CN' : locale;
    const cacheKey = 'wantiss.creator-title.v1:' + locale;
    let pending = false;
    let refreshed = false;
    void AsyncStorage.getItem(cacheKey).then(title => {
      if (!signal.aborted && !refreshed && validTitle(locale, title)) setStored({ locale, title });
    }).catch(() => undefined);
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        const { content } = await fetchPublishedWantissContent(cmsLocale, signal);
        if (signal.aborted) return;
        refreshed = true;
        const published = content.find(row => row.content_key === key && row.locale === cmsLocale)?.payload.friend_works_title;
        if (validTitle(locale, published)) {
          setStored({ locale, title: published });
          await AsyncStorage.setItem(cacheKey, published);
        } else {
          setStored(current => current?.locale === locale ? undefined : current);
          await AsyncStorage.removeItem(cacheKey);
        }
      } catch {
        // Keep the last valid published title if refresh is unavailable.
      } finally {
        pending = false;
      }
    }
    void refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { controller.abort(); subscription.remove(); };
  }, [locale]);

  const template = stored?.locale === locale ? stored.title : translateMain(source, locale);
  return template.replace('{nickname}', () => nickname?.trim() || translateMain('Wantiss member', locale));
}
