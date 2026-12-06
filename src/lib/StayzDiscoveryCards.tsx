import { Pressable, Text, View } from 'react-native';
import type { useStayzDiscovery } from './useStayzDiscovery';

export function StayzDiscoveryCards({ results, copy }: {
  results: ReturnType<typeof useStayzDiscovery>;
  copy: Record<string, string>;
}) {
  const { page, opening, routeError, hasPrevious } = results;
  if (!page && !routeError && !hasPrevious) return null;
  return <View style={{ paddingHorizontal: 8 }}>
    {routeError ? <Text accessibilityLiveRegion="polite" style={{ padding: 10 }}>{copy.search_unavailable}</Text> : null}
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {[0, 1].map(column => <View key={column} style={{ flex: 1, minWidth: 0 }}>
        {page?.entries.filter((_, index) => index % 2 === column).map(entry =>
          <Pressable key={entry.entryId} accessibilityRole="button" disabled={opening}
            accessibilityState={{ disabled: opening }} onPress={() => void results.open(entry)}
            style={{ borderWidth: 0.5, borderColor: '#E4DDE1', borderRadius: 12, backgroundColor: '#fff', marginBottom: 12, padding: 10, gap: 5 }}>
            <Text style={{ fontSize: 10, color: '#80556F', fontWeight: '600' }}>Stayz</Text>
            <Text style={{ fontSize: 14, color: '#281A22', fontWeight: '600' }}>{entry.listing.title}</Text>
          </Pressable>)}
      </View>)}
    </View>
    {page?.next ? <Pressable accessibilityRole="button" onPress={results.next} style={{ padding: 12, alignItems: 'center' }}>
      <Text style={{ color: '#BF008E', fontWeight: '600' }}>{copy.home_discovery_more}</Text>
    </Pressable> : null}
    {hasPrevious ? <Pressable accessibilityRole="button" onPress={results.first} style={{ padding: 12, alignItems: 'center' }}>
      <Text style={{ color: '#BF008E', fontWeight: '600' }}>{copy.home_discovery_refresh}</Text>
    </Pressable> : null}
  </View>;
}
