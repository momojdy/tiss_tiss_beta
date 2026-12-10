import {useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {useAppearance} from '../appearance/useAppearance';
import {featureMode} from '../appearance/preferences';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DEFAULT_PALETTE, FEATURE_PALETTE_KEY, FEATURE_PALETTE_LOCALE, decodePublishedPalette, featurePalette,featureOrigin} from './contract';

const cacheKey = 'wantiss-feature-palettes-v1';
const listeners = new Set<() => void>();
let snapshot = DEFAULT_PALETTE;
let stop: (() => void) | undefined;
let diskWrites = Promise.resolve();

function accept(next: typeof snapshot) {
  if (next.version <= snapshot.version) return false;
  snapshot = next;
  listeners.forEach(listener => listener());
  return true;
}

function start() {
  let active = true;
  let request: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  const refresh = async () => {
    if (!active || request) return;
    clearTimeout(timer);
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const {supabase}=await import('../../lib/supabase');
      if (!active || controller.signal.aborted) return;
      const {data, error} = await supabase.from('wantiss_cms_content').select('version,payload')
        .eq('content_key', FEATURE_PALETTE_KEY).eq('locale', FEATURE_PALETTE_LOCALE)
        .eq('status', 'published').order('version', {ascending: false}).limit(1)
        .abortSignal(controller.signal).maybeSingle();
      if (!active) return;
      if (error) throw error;
      if (data) {
        const next = decodePublishedPalette(data);
        if (!next) throw new Error('Invalid published feature palette');
        if (accept(next)) {
          diskWrites = diskWrites.then(() => AsyncStorage.setItem(cacheKey, JSON.stringify(next))).catch(() => {});
        }
      }
      failures = 0;
    } catch {
      failures += 1;
    } finally {
      clearTimeout(timeout);
      request = undefined;
      if (active) timer = setTimeout(() => {
        if (AppState.currentState !== 'background') void refresh();
      }, failures ? Math.min(30000, 1000 * 2 ** Math.min(failures, 5)) : 30000);
    }
  };
  void AsyncStorage.getItem(cacheKey).then(raw => {
    if (!active || !raw) return;
    const cached = decodePublishedPalette(JSON.parse(raw));
    if (cached) accept(cached);
  }).catch(() => {});
  const foreground = AppState.addEventListener('change', state => {
    if (state === 'active') void refresh();
  });
  const disconnect = NetInfo.addEventListener(state => {
    if (state.isConnected && state.isInternetReachable !== false) void refresh();
  });
  void refresh();
  return () => {
    active = false;
    clearTimeout(timer);
    request?.abort();
    foreground.remove();
    disconnect();
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  stop ??= start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop?.();
      stop = undefined;
    }
  };
}

export function usePaletteDocument() {
  return useSyncExternalStore(subscribe, () => snapshot, () => DEFAULT_PALETTE).payload;
}

export function useFeaturePalette(feature: unknown, dark?: boolean) {
  const {preferences}=useAppearance();
  const mode=featureMode(preferences,featureOrigin(feature)??'main');
  return featurePalette(usePaletteDocument(), feature, (dark ?? mode==='dark')?'dark':'light');
}
