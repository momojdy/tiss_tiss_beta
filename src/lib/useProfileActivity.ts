import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import type { WorkReaction } from '../shared/member/work-reactions';
import { createProfileActivityStore, type ProfileActivityKind, type WorkActivityKind } from './profileActivityStore';
import { profileActivityBackend } from './profileActivityBackend';

const store = createProfileActivityStore(AsyncStorage, profileActivityBackend);

export function useProfileActivity(owner?: string) {
  const getSnapshot = useCallback(() => store.snapshot(owner), [owner]);
  const snapshot = useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
  const reload = useCallback(() => owner ? store.hydrate(owner, true) : Promise.resolve(), [owner]);
  useEffect(() => {
    void reload();
    if (!owner) return;
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void reload(); });
    return () => sub.remove();
  }, [owner, reload]);
  const toggle = useCallback((kind: ProfileActivityKind, id: string, selected?: boolean) => (
    owner ? store.toggle(owner, kind, id, selected) : Promise.resolve(false)
  ), [owner]);
  const toggleWork = useCallback((kind: WorkActivityKind, id: string, selected?: boolean) => (
    owner ? store.toggleWork(owner, kind, id, selected) : Promise.resolve(false)
  ), [owner]);
  const reactToWork = useCallback((id: string, reaction: WorkReaction | null) => (
    owner ? store.reactToWork(owner, id, reaction) : Promise.resolve(false)
  ), [owner]);
  return { ...snapshot, reload, toggle, toggleWork, reactToWork };
}
