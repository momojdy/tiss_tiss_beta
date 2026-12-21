import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DESTINATIONS } from './stayzPlaces';
import { useStayzApi } from './stayzApiContext';
import { useStayzSearch } from './stayzSearchContext';
import { useStayzTheme } from './stayzThemeContext';
import { Place } from './stayzTypes';
import { StayzRow } from './stayzRow';
import { StayzSheet } from './stayzSheet';
import { StayzTextField } from './stayzTextField';
import { StayzTxt } from './stayzTxt';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const StayzWhereSheet = ({ visible, onClose }: Props) => {
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const { setSearch, locate, locationStatus, search } = useStayzSearch();
  const [q, setQ] = useState('');
  const [result, setResult] = useState<{query:string;places:Place[]}>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const query = q.trim();
  const found = result?.query === query ? result.places : [];

  useEffect(() => {
    setResult(undefined);
    setError(false);
    setBusy(false);
    if (!visible || query.length < 3 || !api.searchPlaces) return;
    const controller = new AbortController();
    setBusy(true);
    const timer = setTimeout(() => {
      void api.searchPlaces!(query, controller.signal).then(results => {
        if (!controller.signal.aborted) setResult({query,places:results});
      }).catch(() => {
        if (!controller.signal.aborted) setError(true);
      }).finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    }, 350);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [api, query, visible, retry]);

  const close = () => { Keyboard.dismiss(); setQ(''); onClose(); };
  const pick = (p: Place) => { setSearch({ place: p }); close(); };
  const filtered = DESTINATIONS.filter(d => normalize(d.label + ' ' + (d.sub ?? '')).includes(normalize(query)));
  const results = [...found, ...filtered.filter(p => !found.some(f => normalize(f.label) === normalize(p.label) && Math.abs(f.lat-p.lat)<0.1 && Math.abs(f.lng-p.lng)<0.1))];
  const useHere = async () => {
    if (locationStatus === 'locating') return;
    Keyboard.dismiss();
    if (await locate()) close();
  };

  return (
    <StayzSheet visible={visible} title="Where to?" onClose={close}
      pinned={<StayzTextField value={q} onChangeText={setQ} placeholder="Search a city or area" autoCorrect={false} returnKeyType="search" maxLength={120} />}>
      <StayzRow icon="locate" label="Current location" sub={search.place?.current ? search.place.sub ?? 'Using your location' : 'Use where I am now'} onPress={useHere} right={locationStatus === 'locating' ? <ActivityIndicator color={colors.brand} /> : undefined} />
      {locationStatus === 'denied' ? <StayzTxt sub>Location permission denied. Search manually or enable it in Android or iOS settings.</StayzTxt> : null}
      {busy ? <ActivityIndicator color={colors.brand} /> : null}
      {results.map(p => (
        <StayzRow key={p.label+':'+p.lat+':'+p.lng} icon="location-outline" label={p.label} sub={p.sub} onPress={() => pick(p)} right={search.place?.label === p.label ? <Ionicons name="checkmark" size={20} color={colors.brand} /> : undefined} />
      ))}
      {found.length ? <StayzTxt v="caption" sub>Place suggestions by Geoapify</StayzTxt> : null}
      {error ? <Pressable accessibilityRole="button" onPress={() => setRetry(v => v+1)}><StayzTxt color={colors.brand}>Location search unavailable. Tap to retry.</StayzTxt></Pressable> : null}
      {!busy && !error && !results.length && query.length >= 3 ? <StayzTxt sub>No places found.</StayzTxt> : null}
    </StayzSheet>
  );
};
