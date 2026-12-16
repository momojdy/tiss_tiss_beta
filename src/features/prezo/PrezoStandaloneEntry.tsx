import React, { useEffect, useMemo, useState } from 'react';
import {useFeatureAppearance} from '../../shared/appearance/useAppearance';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PrezoShell } from '../../components/prezo/navigation/PrezoShell';
import type { PrezoRepository } from '../../data/prezo/PrezoRepository';
import {readPrezoAccountAddresses} from '../../data/prezo/prezoAccountAddresses';
import { createUnconnectedRepository } from '../../data/prezo/unconnectedRepository';
import type { PrezoRoute, PrezoThemeMode } from '../../types/prezo';
import { PrezoCampaignActionsProvider } from './PrezoCampaignActions';
import { PrezoDataProvider, usePrezoData } from './PrezoDataContext';
import { PrezoEnvironmentProvider } from './PrezoEnvironment';
import { PrezoExploreProvider } from './PrezoExploreContext';
import { PrezoNavigationProvider } from './PrezoNavigationContext';
import { PrezoThemeProvider } from './PrezoThemeContext';
import { PrezoToastProvider } from './PrezoToastContext';
import { usePrezoFonts } from './usePrezoFonts';

export interface PrezoStandaloneEntryProps {
  repository?: PrezoRepository;
  addressOwner?: string;
  currencySymbol?: string;
  initialTheme?: PrezoThemeMode;
  initialRoute?: PrezoRoute;
  onExitRequested?: () => void;
}

const SavedThemeSync = ({ setMode }: { setMode: (mode: PrezoThemeMode) => void }) => {
  const data = usePrezoData();
  const saved = data.preferences.status === 'ready' ? data.preferences.data.theme : null;
  useEffect(() => {
    if (saved) setMode(saved);
  }, [saved, setMode]);
  return null;
};

export const PrezoStandaloneEntry = ({
  repository,
  addressOwner,
  currencySymbol = '$',
  initialTheme,
  initialRoute,
  onExitRequested,
}: PrezoStandaloneEntryProps) => {
  const fontsReady = usePrezoFonts();
  const [legacyMode,setLegacyMode]=useState<PrezoThemeMode>(initialTheme??'light');
  const {mode,setMode}=useFeatureAppearance('prezo',legacyMode);
  const accountOwner=repository?undefined:addressOwner;
  const activeRepository=useMemo(()=>{
    const fallback=createUnconnectedRepository();
    if(repository)return repository;
    if(!accountOwner)return fallback;
    return {...fallback,addresses:{...fallback.addresses,list:()=>readPrezoAccountAddresses(accountOwner)}};
  },[repository,accountOwner]);

  if (!fontsReady) return null;

  return (
    <SafeAreaProvider>
      <PrezoEnvironmentProvider currencySymbol={currencySymbol} addressOwner={accountOwner}>
        <PrezoThemeProvider mode={mode} setMode={setMode}>
          <PrezoToastProvider>
            <PrezoDataProvider key={accountOwner} repository={activeRepository}>
              <SavedThemeSync setMode={setLegacyMode} />
              <PrezoNavigationProvider initialRoute={initialRoute} onExitRequested={onExitRequested}>
                <PrezoExploreProvider>
                  <PrezoCampaignActionsProvider>
                    <PrezoShell />
                  </PrezoCampaignActionsProvider>
                </PrezoExploreProvider>
              </PrezoNavigationProvider>
            </PrezoDataProvider>
          </PrezoToastProvider>
        </PrezoThemeProvider>
      </PrezoEnvironmentProvider>
    </SafeAreaProvider>
  );
};

export default PrezoStandaloneEntry;

