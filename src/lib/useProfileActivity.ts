import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { createProfileActivityStore, type ProfileActivityKind } from './profileActivityStore';

const store = createProfileActivityStore(AsyncStorage);

export function useProfileActivity(owner?: string) {
  const getSnapshot = useCallback(() => store.snapshot(owner), [owner]);
  const snapshot = useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
  const reload = useCallback(() => {
    if (owner) void store.hydrate(owner);
  }, [owner]);
  useEffect(reload, [reload]);
  const toggle = useCallback((kind: ProfileActivityKind, id: string, selected?: boolean) => (
    owner ? store.toggle(owner, kind, id, selected) : Promise.resolve(false)
  ), [owner]);
  return { ...snapshot, reload, toggle };
}
