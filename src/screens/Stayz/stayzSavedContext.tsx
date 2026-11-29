import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useStayzApi } from './stayzApiContext';

interface SavedValue {
  ids: string[];
  loading: boolean;
  error: string | null;
  toggle: (id: string) => Promise<void>;
  reload: () => Promise<void>;
}

const SavedContext = createContext<SavedValue | null>(null);

export const StayzSavedProvider = ({ children }: { children: React.ReactNode }) => {
  const api = useStayzApi();
  const [ids, setIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIds(await api.listSaved());
    } catch {
      setError('Saved stays could not load.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  const toggle = useCallback(
    async (id: string) => {
      setIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
      try {
        setIds(await api.toggleSaved(id));
      } catch {
        Alert.alert('Stay not saved', 'Please try again.');
        await reload();
      }
    },
    [api, reload],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo(() => ({ ids, loading, error, toggle, reload }), [ids, loading, error, toggle, reload]);
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
};

export const useStayzSaved = () => {
  const v = useContext(SavedContext);
  if (!v) throw new Error('StayzSavedProvider missing');
  return v;
};
