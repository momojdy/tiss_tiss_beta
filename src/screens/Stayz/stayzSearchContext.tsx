import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { Filters, Place, SearchState } from './stayzTypes';
import { addDays, today } from './stayzDates';
import { defaultFilters } from './stayzListings';
import { getCurrentPlace } from './stayzLocation';

type LocationStatus = 'locating' | 'granted' | 'denied' | 'unavailable';

interface SearchValue {
  search: SearchState;
  filters: Filters;
  locationStatus: LocationStatus;
  setSearch: (patch: Partial<SearchState>) => void;
  setFilters: (f: Filters) => void;
  locate: () => Promise<boolean>;
  setMode: (mode: SearchState['mode']) => void;
}

const initial = (): SearchState => ({
  mode: 'overnight',
  place: null,
  date: today(),
  endDate: addDays(today(), 1),
  time: '10:00',
  hours: 3,
  windowIndex: 0,
  adults: 2,
  children: 0,
  rooms: 1,
});

const SearchContext = createContext<SearchValue | null>(null);

export const StayzSearchProvider = ({ children, initialSearch, initialFilters }: { children: React.ReactNode;initialSearch?:SearchState;initialFilters?:Filters }) => {
  const [search, setSearchState] = useState<SearchState>(()=>initialSearch??initial());
  const [filters, setFilters] = useState<Filters>(()=>initialFilters??defaultFilters());
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('unavailable');
  const locating = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);

  const setSearch = useCallback((patch: Partial<SearchState>) => setSearchState(prev => ({ ...prev, ...patch })), []);

  const locate = useCallback(async () => {
    if (locating.current) return false;
    locating.current = true;
    setLocationStatus('locating');
    try {
      const r = await getCurrentPlace();
      if (!active.current) return false;
      if (r.status === 'granted') {
        setSearchState(prev => ({ ...prev, place: r.place as Place }));
        setLocationStatus('granted');
        return true;
      }
      setLocationStatus(r.status);
      if (r.status === 'denied') {
        try { await Linking.openSettings(); } catch { Alert.alert('Location access is off', 'Choose a destination or enable location in settings.'); }
      } else {
        Alert.alert('Location unavailable', 'Try again or choose a destination.');
      }
      return false;
    } finally {
      locating.current = false;
    }
  }, []);

  const setMode = useCallback((mode: SearchState['mode']) => {
    setSearchState(prev => {
      const next = { ...prev, mode };
      if (mode === 'extended' && next.endDate < addDays(next.date, 7)) next.endDate = addDays(next.date, 7);
      if (mode === 'overnight' && next.endDate > addDays(next.date, 6)) next.endDate = addDays(next.date, 1);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ search, filters, locationStatus, setSearch, setFilters, locate, setMode }), [search, filters, locationStatus, setSearch, locate, setMode]);
  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
};

export const useStayzSearch = () => {
  const v = useContext(SearchContext);
  if (!v) throw new Error('StayzSearchProvider missing');
  return v;
};
