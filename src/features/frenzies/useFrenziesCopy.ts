import { useMemo } from 'react';
import { useWantissLanguage } from '../../lib/wantissLanguage';
import { getFrenziesCopy } from './copy';

export function useFrenziesCopy() {
  const { locale } = useWantissLanguage();
  return useMemo(() => getFrenziesCopy(locale), [locale]);
}
