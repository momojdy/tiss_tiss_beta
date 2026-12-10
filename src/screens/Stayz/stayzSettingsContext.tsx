import {useFeatureAppearance} from '../../shared/appearance/useAppearance';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CurrencyCode } from './stayzTypes';
import { Rates, formatMoney } from './stayzMoney';
import { fallbackRates, loadRates } from './stayzRates';
import { readJSON, writeJSON } from './stayzStorage';

interface Settings {
  currency: CurrencyCode;
  dark: boolean;
}

interface SettingsValue extends Settings {
  rates: Rates;
  setCurrency: (c: CurrencyCode) => void;
  setDark: (v: boolean) => void;
  money: (usd: number) => string;
}

const KEY = 'stayz.settings.v1';
const SettingsContext = createContext<SettingsValue | null>(null);

export const StayzSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  const [s, setS] = useState<Settings>({ currency: 'USD', dark: false });
  const [rates, setRates] = useState<Rates>(fallbackRates());
  const appearance=useFeatureAppearance('stayz',s.dark?'dark':'light');

  useEffect(() => {
    readJSON<Settings>(KEY, { currency: 'USD', dark: false }).then(setS);
    loadRates().then(setRates);
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setS(prev => {
      const next = { ...prev, ...patch };
      writeJSON(KEY, next);
      return next;
    });
  }, []);

  const value = useMemo<SettingsValue>(
    () => ({
      ...s,
      rates,
      setCurrency: currency => update({ currency }),
      dark:appearance.dark,
      setDark: dark => {void appearance.setMode(dark?'dark':'light');},
      money: usd => formatMoney(usd, s.currency, rates),
    }),
    [s, rates, update,appearance.dark,appearance.setMode],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export const useStayzSettings = () => {
  const v = useContext(SettingsContext);
  if (!v) throw new Error('StayzSettingsProvider missing');
  return v;
};
