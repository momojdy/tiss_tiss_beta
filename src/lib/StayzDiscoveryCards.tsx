import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { stayzCoverUrl, stayzNightlyPrice } from './homeStayzDiscovery';
import type { ListingEntry } from './homeListingContract';
import type { useStayzDiscovery } from './useStayzDiscovery';

function StayzDiscoveryCard({ entry, opening, open, dark=false }: {
  dark?: boolean;
  entry: ListingEntry;
  opening: boolean;
  open: () => void;
}) {
  const cover = entry.listing.media[0];
  const uri = stayzCoverUrl(entry);
  const [failedUrl, setFailedUrl] = useState<string>();
  const price = stayzNightlyPrice(entry.listing.price);
  return <Pressable accessibilityRole="button" disabled={opening}
    accessibilityState={{ disabled: opening }} onPress={open}
    style={{ borderWidth: 0.5, borderColor: dark?'#3C3341':'#E4DDE1', borderRadius: 12, backgroundColor: dark?'#221C27':'#fff', overflow: 'hidden', marginBottom: 12 }}>
    {cover && uri && failedUrl !== uri ? <Image source={{ uri }} resizeMode="contain"
      onError={() => setFailedUrl(uri)} accessibilityIgnoresInvertColors
      style={{ width: '100%', aspectRatio: Math.min(2, Math.max(0.75, cover.width / cover.height)) }} /> : null}
    <View style={{ padding: 10, gap: 5 }}>
      <Text style={{ fontSize: 10, color: dark?'#F485D2':'#80556F', fontWeight: '600' }}>Stayz</Text>
      <Text style={{ fontSize: 14, color: dark?'#F5EFF6':'#281A22', fontWeight: '600' }}>{entry.listing.title}</Text>
      {price ? <Text style={{ fontSize: 12, color: dark?'#F5EFF6':'#281A22' }}>{price} nightly base rate</Text> : null}
    </View>
  </Pressable>;
}

export function StayzDiscoveryCards({ results, copy, dark=false }: {
  dark?: boolean;
  results: ReturnType<typeof useStayzDiscovery>;
  copy: Record<string, string>;
}) {
  const { page, opening, routeError, hasPrevious } = results;
  if (!page && !routeError && !hasPrevious) return null;
  return <View style={{ paddingHorizontal: 8 }}>
    {routeError ? <Text accessibilityLiveRegion="polite" style={{ padding: 10, color:dark?'#B7ABB9':undefined }}>{copy.search_unavailable}</Text> : null}
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {[0, 1].map(column => <View key={column} style={{ flex: 1, minWidth: 0 }}>
        {page?.entries.filter((_, index) => index % 2 === column).map(entry =>
          <StayzDiscoveryCard key={entry.entryId} entry={entry} opening={opening} dark={dark} open={() => void results.open(entry)} />
        )}
      </View>)}
    </View>
    {page?.next ? <Pressable accessibilityRole="button" onPress={results.next} style={{ padding: 12, alignItems: 'center' }}>
      <Text style={{ color: dark?'#F485D2':'#BF008E', fontWeight: '600' }}>{copy.home_discovery_more}</Text>
    </Pressable> : null}
    {hasPrevious ? <Pressable accessibilityRole="button" onPress={results.first} style={{ padding: 12, alignItems: 'center' }}>
      <Text style={{ color: dark?'#F485D2':'#BF008E', fontWeight: '600' }}>{copy.home_discovery_refresh}</Text>
    </Pressable> : null}
  </View>;
}
