import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DefaultTheme, DarkTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SupabaseClient } from '@supabase/supabase-js';
import { StayzRootNavigator } from './stayzRootNavigator';
import { StayzApi } from './stayzApi';
import { createSupabaseApi } from './stayzSupabaseApi';
import { StayzApiProvider } from './stayzApiContext';
import { StayzDraftProvider, useStayzDraft } from './stayzDraftContext';
import { HostActions, StayzHostProvider } from './stayzHostContext';
import { StayzSavedProvider } from './stayzSavedContext';
import { StayzSearchProvider, useStayzSearch } from './stayzSearchContext';
import { StayzSettingsProvider, useStayzSettings } from './stayzSettingsContext';
import { StayzThemeProvider, useStayzTheme } from './stayzThemeContext';
import {captureStayzResume,clearStayzResume,type StayzResumeState} from './stayzResume';
export type {StayzResumeState} from './stayzResume';
import { StayzContentProvider } from './stayzContent';

export type StayzAppProps = Partial<HostActions> & {resumeState?:StayzResumeState} & ({client:SupabaseClient;api?:never}|{api:StayzApi;client?:never});

const noop = () => undefined;

const Themed = ({resumeState}:{resumeState?:StayzResumeState}) => {
  const { dark } = useStayzSettings();
  return (
    <StayzThemeProvider isDark={dark}>
      <Navigation resumeState={resumeState} />
    </StayzThemeProvider>
  );
};

const Navigation = ({resumeState}:{resumeState?:StayzResumeState}) => {
  const { colors, isDark } = useStayzTheme();
  const theme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.bg, card: colors.card, text: colors.text, border: colors.line, primary: colors.brand } };
  }, [colors, isDark]);
  return (
    <NavigationContainer theme={theme} initialState={resumeState?.navigation} onStateChange={state=>{if(resumeState)resumeState.navigation=state;}}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <StayzRootNavigator />
    </NavigationContainer>
  );
};

const HostBridge=({resumeState,actions,children}:{resumeState?:StayzResumeState;actions:HostActions;children:React.ReactNode})=>{
 const {search,filters}=useStayzSearch();const {draft}=useStayzDraft();
 const bridged=useMemo<HostActions>(()=>{
  const save=()=>{if(resumeState)captureStayzResume(resumeState,search,filters,draft);};
  return {onOpenWallet:()=>{save();actions.onOpenWallet();},onListProperty:()=>{save();actions.onListProperty();},onExitToWantiss:()=>{if(resumeState)clearStayzResume(resumeState);actions.onExitToWantiss();}};
 },[resumeState,search,filters,draft,actions]);
 return <StayzHostProvider actions={bridged}>{children}</StayzHostProvider>;
};

export const StayzApp = ({ client, api, resumeState, onOpenWallet = noop, onExitToWantiss = noop, onListProperty = noop }: StayzAppProps) => {
  const resolved = useMemo<StayzApi | null>(() => {
    if (api) return api;
    const db = client;
    return db ? createSupabaseApi(db) : null;
  }, [api, client]);

  const actions = useMemo(() => ({ onOpenWallet, onExitToWantiss, onListProperty }), [onOpenWallet, onExitToWantiss, onListProperty]);

  if (!resolved) return (
    <SafeAreaProvider>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        <Text accessibilityRole="header">Stayz is unavailable</Text>
        <Pressable accessibilityRole="button" onPress={onExitToWantiss} style={{ padding: 16 }}><Text>Back to Wantiss</Text></Pressable>
      </View>
    </SafeAreaProvider>
  );

  return (
    <SafeAreaProvider>
      <StayzSettingsProvider>
        <StayzApiProvider api={resolved}>
          <StayzContentProvider api={resolved}>
            <StayzSearchProvider initialSearch={resumeState?.search} initialFilters={resumeState?.filters}>
              <StayzSavedProvider>
                <StayzDraftProvider initialDraft={resumeState?.draft}>
                  <HostBridge resumeState={resumeState} actions={actions}><Themed resumeState={resumeState}/></HostBridge>
                </StayzDraftProvider>
              </StayzSavedProvider>
            </StayzSearchProvider>
          </StayzContentProvider>
        </StayzApiProvider>
      </StayzSettingsProvider>
    </SafeAreaProvider>
  );
};
