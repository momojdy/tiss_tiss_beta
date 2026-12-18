import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { validHomeSearchQuery } from './homeSearch';

const LIMIT = 10;
const keyFor = (owner: string) => '@wantiss/home-search-history/v1/' + owner;

function decode(value: string | null): string[] {
  if (!value) return [];
  try {
    const items: unknown = JSON.parse(value);
    return Array.isArray(items) ? items.filter((item): item is string =>
      typeof item === 'string' && validHomeSearchQuery(item)).slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

/** Private history never goes to the search service, including when clearing it. */
export function useHomeSearchHistory(owner?: string) {
  const [saved, setSaved] = useState<{ owner: string; items: string[] }>();
  const writes = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    if (!owner) return;
    let active = true;
    void writes.current.then(() => AsyncStorage.getItem(keyFor(owner))).then(value => {
      if (active) setSaved({ owner, items: decode(value) });
    }).catch(() => {
      if (active) setSaved({ owner, items: [] });
    });
    return () => { active = false; };
  }, [owner]);

  const record = useCallback((query: string) => {
    if (!owner || !validHomeSearchQuery(query)) return;
    writes.current = writes.current.then(async () => {
      const value = query.trim();
      const key = keyFor(owner);
      const existing = decode(await AsyncStorage.getItem(key));
      const items = [value, ...existing.filter(item => item.toLowerCase() !== value.toLowerCase())].slice(0, LIMIT);
      await AsyncStorage.setItem(key, JSON.stringify(items));
      setSaved(previous => previous?.owner === owner ? { owner, items } : previous);
    }).catch(() => {});
  }, [owner]);

  const clear = useCallback(() => {
    if (!owner) return;
    writes.current = writes.current.then(async () => {
      await AsyncStorage.removeItem(keyFor(owner));
      setSaved(previous => previous?.owner === owner ? { owner, items: [] } : previous);
    }).catch(() => {});
  }, [owner]);

  const remove = useCallback((query:string)=>{
    if(!owner)return;
    writes.current=writes.current.then(async()=>{
      const key=keyFor(owner),items=decode(await AsyncStorage.getItem(key)).filter(item=>item.toLowerCase()!==query.toLowerCase());
      if(items.length)await AsyncStorage.setItem(key,JSON.stringify(items));else await AsyncStorage.removeItem(key);
      setSaved(previous=>previous?.owner===owner?{owner,items}:previous);
    }).catch(()=>{});
  },[owner]);

  return { remove, history: owner && saved?.owner === owner ? saved.items : [], record, clear };
}
