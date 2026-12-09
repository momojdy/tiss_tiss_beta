import React, { useMemo } from 'react';
import { StatusBar } from 'expo-status-bar';
import { DefaultTheme, DarkTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SupabaseClient } from '@supabase/supabase-js';
import { StayzRootNavigator } from './stayzRootNavigator';
import { StayzApi } from './stayzApi';
import { demoApi } from './stayzDemoApi';
import { getSupabase } from './stayzSupabase';
import { createSupabaseApi } from './stayzSupabaseApi';
import { StayzApiProvider } from './stayzApiContext';
import { StayzDraftProvider } from './stayzDraftContext';
import { HostActions, StayzHostProvider } from './stayzHostContext';
import { StayzSavedProvider } from './stayzSavedContext';
import { StayzSearchProvider } from './stayzSearchContext';
import { StayzSettingsProvider, useStayzSettings } from './stayzSettingsContext';
import { StayzThemeProvider, useStayzTheme } from './stayzThemeContext';

export interface StayzAppProps extends Partial<Omit<HostActions, 'onExitFromSaved'>> {
  client?: SupabaseClient;
  api?: StayzApi;
  initialPropertyId?: string;
  initialTab?: 'Saved';
}

const noop = () => undefined;
type StayzEntry = Pick<StayzAppProps, 'initialPropertyId' | 'initialTab'>;

const Themed = (entry: StayzEntry) => {
  const { dark } = useStayzSettings();
  return (
    <StayzThemeProvider isDark={dark}>
      <Navigation {...entry} />
    </StayzThemeProvider>
  );
};

const Navigation = ({ initialPropertyId, initialTab }: StayzEntry) => {
  const { colors, isDark } = useStayzTheme();
  const theme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.bg, card: colors.card, text: colors.text, border: colors.line, primary: colors.brand } };
  }, [colors, isDark]);
  const initialState = initialPropertyId
    ? { index: 1, routes: [{ name: 'Tabs' }, { name: 'Property', params: { id: initialPropertyId, chooseDates: true } }] }
    : initialTab ? { index: 0, routes: [{ name: 'Tabs', state: { routes: [{ name: initialTab }] } }] } : undefined;
  return (
    <NavigationContainer theme={theme} initialState={initialState}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <StayzRootNavigator />
    </NavigationContainer>
  );
};

export const StayzApp = ({ client, api, initialPropertyId, initialTab, onOpenWallet = noop, onExitToWantiss = noop, onListProperty = noop }: StayzAppProps) => {
  const resolved = useMemo<StayzApi>(() => {
    if (api) return api;
    const db = client ?? getSupabase();
    return db ? createSupabaseApi(db) : demoApi;
  }, [api, client]);

  const actions = useMemo(() => ({ onOpenWallet, onExitToWantiss, onListProperty, onExitFromSaved: initialTab === 'Saved' ? onExitToWantiss : undefined }), [initialTab, onOpenWallet, onExitToWantiss, onListProperty]);

  return (
    <SafeAreaProvider>
      <StayzSettingsProvider>
        <StayzApiProvider api={resolved}>
          <StayzHostProvider actions={actions}>
            <StayzSearchProvider>
              <StayzSavedProvider>
                <StayzDraftProvider>
                  <Themed initialPropertyId={initialPropertyId} initialTab={initialTab} />
                </StayzDraftProvider>
              </StayzSavedProvider>
            </StayzSearchProvider>
          </StayzHostProvider>
        </StayzApiProvider>
      </StayzSettingsProvider>
    </SafeAreaProvider>
  );
};
