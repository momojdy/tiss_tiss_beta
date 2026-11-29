import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzScreen } from './stayzScreen';
import { StayzSection } from './stayzSection';
import { StayzPropertyCard } from './stayzPropertyCard';
import { StayzStateView, StayzErrorView, StayzCardSkeleton } from './stayzStates';
import { StayzTxt } from './stayzTxt';
import { StayzSearchPanel } from './stayzSearchPanel';
import { DESTINATIONS, THEMES } from './stayzPlaces';
import { useStayzAsync } from './stayzUseAsync';
import { distanceFrom } from './stayzListings';
import { RootStackParamList } from './stayzNavigationTypes';
import { useStayzApi } from './stayzApiContext';
import { useStayzSearch } from './stayzSearchContext';
import { useStayzTheme } from './stayzThemeContext';
import { addDays, fmtDate } from './stayzDates';
import { StayzPhotoSlot } from './stayzPhotoSlot';
import { StayzWhereSheet } from './stayzWhereSheet';
import { StayzQuickMenu } from './stayzQuickMenu';
import { StayzSheet } from './stayzSheet';
import { useStayzHost } from './stayzHostContext';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const destinationPhotos: Record<string, string> = {
  'Port-au-Prince': 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=480&q=65',
  'Cap-Haïtien': 'https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=480&q=65',
  Jacmel: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=480&q=65',
  'Les Cayes': 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=480&q=65',
  Labadee: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=480&q=65',
};

const popularDestinations = [
  { label: 'Port-au-Prince', sub: 'Capital energy, markets & nightlife', place: DESTINATIONS[0] },
  { label: 'Cap-Haïtien', sub: 'History, harbor & the Citadelle', place: DESTINATIONS[3] },
  { label: 'Jacmel', sub: 'Art, beaches & carnival', place: DESTINATIONS[2] },
  { label: 'Les Cayes', sub: 'Southern coast', place: DESTINATIONS[7] },
  { label: 'Labadee', sub: 'North-coast beaches', place: { label: 'Labadee', sub: 'Nord, Haiti', lat: 19.77, lng: -72.25 } },
];

const stayCategories = [
  { key: 'hotels', filterType: 'Hotel', title: 'Hotels', tone: '#FCEDEC', source: require('../../assets/Stayz/stayzHotels.png'), icon: 'bed-outline' as const },
  { key: 'resorts', filterType: 'Resort', title: 'Resorts', tone: '#E6F2FF', source: require('../../assets/Stayz/stayzResorts.png'), icon: 'sunny-outline' as const },
  { key: 'apartments', filterType: 'Apartment', title: 'Apartments', tone: '#E8F4F0', source: require('../../assets/Stayz/apartmentsStayz.png'), icon: 'business-outline' as const },
  { key: 'guesthouses', filterType: 'Guesthouse', title: 'Guest houses', tone: '#FBEAEA', source: require('../../assets/Stayz/stayzGuestHouse.png'), icon: 'cafe-outline' as const },
  { key: 'villas', filterType: 'Villa', title: 'Villas', tone: '#F4EDFA', source: require('../../assets/Stayz/stayzVilla.png'), icon: 'home-outline' as const },
];





const specialOffers = [
  { title: 'Explore day-use stays', tag: 'DAY USE', tone: '#FCEBEC', accent: '#C92532', mode: 'dayuse' as const },
  { title: 'Stay a little longer', tag: 'LONG STAYS', tone: '#E6F2FF', accent: '#2F80ED', mode: 'extended' as const },
];

export const StayzHomeScreen = () => {
  const nav = useNavigation<Nav>();
  const { colors, isDark } = useStayzTheme();
  const api = useStayzApi();
  const { search, setSearch, setMode, filters, setFilters, locationStatus, locate } = useStayzSearch();
  const { onExitToWantiss } = useStayzHost();
  const [where, setWhere] = useState(false);
  const [searchPopup, setSearchPopup] = useState(false);
  const [unread, setUnread] = useState(false);
  const [recentPlaces, setRecentPlaces] = useState<(typeof DESTINATIONS)[number][]>([]);



  const nearby = useStayzAsync(
    () =>
      api.searchListings({ mode: search.mode, start: search.date, end: search.mode === 'overnight' || search.mode === 'extended' ? search.endDate : addDays(search.date, 1) }),
    [api, search.mode, search.date, search.endDate],
  );
  const hourly = useStayzAsync(
    () => api.searchListings({ mode: 'hourly', start: search.date, end: addDays(search.date, 1) }),
    [api, search.date],
  );

  useFocusEffect(
    useCallback(() => {
      let active=true;
      const load=()=>{void api.listNotices().then(n => {if(active)setUnread(n.some(x => !x.read));}).catch(()=>undefined);};
      load();const timer=setInterval(load,15000);return()=>{active=false;clearInterval(timer);};
    }, [api]),
  );

  const sorted = (nearby.data ?? []).filter(listing => !search.place || (distanceFrom(listing, search.place) ?? Infinity) <= 50).sort((a, b) => (distanceFrom(a, search.place) ?? Infinity) - (distanceFrom(b, search.place) ?? Infinity));
  const hourlySorted = (hourly.data ?? []).slice().sort((a, b) => (distanceFrom(a, search.place) ?? 0) - (distanceFrom(b, search.place) ?? 0));
  const recent = recentPlaces.slice(0, 4);

  const rememberPlace = (place: (typeof DESTINATIONS)[number]) => {
    setRecentPlaces(previous => [place, ...previous.filter(p => p.label !== place.label)].slice(0, 4));
  };

  const openPlace = (place: (typeof DESTINATIONS)[number]) => {
    rememberPlace(place);
    setSearch({ place });
    nav.navigate('Results');
  };



  return (
    <StayzScreen back={false} accentStripe={false} contentStyle={styles.content}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.line }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => { if (nav.canGoBack()) nav.goBack(); else onExitToWantiss(); }}
          style={[styles.backButton, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Ionicons name="arrow-back" size={23} color={colors.text} />
        </Pressable>
        <View style={styles.brand}>
          <View style={styles.brandMark}><Ionicons name="bed" size={20} color={colors.brand} /></View>
          <View style={styles.brandCopy}>
            <StayzTxt v="h2" style={[styles.brandName, { color: colors.text }]} cmsKey="stayz.Home.text.15abcb58d291">stayz</StayzTxt>
            <Pressable accessibilityRole="button" accessibilityLabel="Refresh current location" accessibilityState={{ disabled: locationStatus === 'locating', busy: locationStatus === 'locating' }} disabled={locationStatus === 'locating'} onPress={() => { void locate(); }} style={styles.locationLine}>
              {locationStatus === 'locating' ? <ActivityIndicator size="small" color={colors.teal} /> : <Ionicons name="location" size={14} color={colors.teal} />}
              <StayzTxt v="caption" color={colors.teal} numberOfLines={1}>
                {search.place?.current ? (search.place.sub || 'Current location') : search.place?.label ?? 'Current location'}
              </StayzTxt>
              <Ionicons name="chevron-down" size={12} color={colors.teal} />
            </Pressable>
          </View>
        </View>
        <StayzQuickMenu/>
        <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => nav.navigate('Notifications')} style={[styles.bell, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <Ionicons name="notifications-outline" size={22} color={colors.text} />
          {unread ? <View style={styles.dot} /> : null}
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Edit destination, dates, stay type and guests"
        onPress={() => setSearchPopup(true)}
        style={[styles.searchWrap, { backgroundColor: colors.card, borderColor: colors.line }]}
      >
        <View style={[styles.searchSummaryIcon, { backgroundColor: colors.brandSoft }]}>
          <Ionicons name="search" size={19} color={colors.brand} />
        </View>
        <View style={styles.searchSummaryCopy}>
          <StayzTxt v="h3" numberOfLines={1}>
            {search.place?.current ? (search.place.sub || 'Current location') : search.place?.label || 'Choose a location'}
          </StayzTxt>
          <StayzTxt v="caption" sub numberOfLines={1}>
            {fmtDate(search.date)} · {search.adults + search.children} guest{search.adults + search.children === 1 ? '' : 's'} · {search.mode === 'hourly' ? `${search.hours} hours` : search.mode === 'dayuse' ? 'Day use' : search.mode === 'extended' ? 'Extended stay' : 'Overnight'}
          </StayzTxt>
        </View>
        <Ionicons name="chevron-down" size={18} color={colors.sub} />
      </Pressable>
      <StayzSheet visible={searchPopup} title="Plan your stay" onClose={() => setSearchPopup(false)}>
        <StayzSearchPanel onSubmit={() => {
          setSearchPopup(false);
          if (search.place) rememberPlace(search.place as (typeof DESTINATIONS)[number]);
          nav.navigate('Results');
        }} />
      </StayzSheet>

      <View style={styles.sections}>
        <StayzSection title="Find your kind of stay" titleKey="stayz.Home.title.b78c208c3dab">
          <View style={styles.categoryGrid}>
            <View style={styles.categoryTopRow}>
              {stayCategories.slice(0, 2).map(category => (
                <Pressable key={category.key} accessibilityRole="button" onPress={() => { setFilters({ ...filters, types: [category.filterType as any] }); nav.navigate('Results'); }} style={[styles.categoryBig, category.key === 'hotels' && styles.categoryHotelsCard, { backgroundColor: isDark ? colors.card : category.tone }]}>
                  <View style={[styles.categoryBigCopy, category.key === 'hotels' && styles.categoryHotelsCopy]}>
                    <StayzTxt v="h2" style={[styles.categoryBigTitle, { color: category.key === 'resorts' ? '#FFFFFF' : category.key === 'hotels' ? '#000000' : colors.text }]}>{category.title}</StayzTxt>

                  </View>
                  <StayzPhotoSlot source={category.source} style={[styles.categoryBigPhoto, category.key === 'hotels' && styles.categoryHotelsPhoto, category.key === 'resorts' && styles.categoryResortsPhoto]} icon={category.icon} />
                </Pressable>
              ))}
            </View>
            <View style={styles.categoryBottomRow}>
              {stayCategories.slice(2).map(category => (
                <Pressable key={category.key} accessibilityRole="button" onPress={() => { setFilters({ ...filters, types: [category.filterType as any] }); nav.navigate('Results'); }} style={[styles.categorySmall, { backgroundColor: isDark ? colors.card : category.tone }]}>
                  <StayzPhotoSlot source={category.source} style={[styles.categorySmallPhoto, category.key === 'apartments' && styles.categoryApartmentPhoto, category.key === 'villas' && styles.categoryVillaPhoto]} icon={category.icon} />
                  <StayzTxt v="small" bold numberOfLines={2} style={[styles.categorySmallTitle, { color: colors.text }]}>{category.title}</StayzTxt>
                </Pressable>
              ))}
            </View>
          </View>
        </StayzSection>



        <StayzSection title="Explore Haiti differently" titleKey="stayz.Home.title.b0dc67a2ca77">
          <View style={styles.themeList}>
            {THEMES.map((theme, index) => {
              const accents = ['#2F80ED', '#D92D36', '#7656A8', '#B86A24'];
              const tones = [colors.tealSoft, colors.brandSoft, '#F1ECFA', '#FFF1E6'];
              return (
                <Pressable key={theme.key} accessibilityRole="button" onPress={() => openPlace(theme.place)} style={[styles.themeRow, { backgroundColor: colors.card, borderColor: colors.line }]}>
                  <View style={[styles.themeIcon, { backgroundColor: tones[index % tones.length] }]}><Ionicons name={theme.icon} size={21} color={accents[index % accents.length]} /></View>
                  <View style={styles.themeCopy}>
                    <StayzTxt v="h3">{theme.title}</StayzTxt>

                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.sub} />
                </Pressable>
              );
            })}
          </View>
        </StayzSection>

        <StayzSection title="Popular destinations" action={<Pressable accessibilityRole="button" onPress={() => setWhere(true)}><StayzTxt v="small" bold color={colors.brand} cmsKey="stayz.Home.text.d7a8c446069a">See all</StayzTxt></Pressable>} titleKey="stayz.Home.title.179808eb26a1">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.destinationRow}>
            {popularDestinations.map(place => (
              <Pressable key={place.label} accessibilityRole="button" onPress={() => openPlace(place.place)} style={styles.destinationCard}>
                <StayzPhotoSlot uri={destinationPhotos[place.label]} style={styles.destinationImage} icon="location-outline" />
                <View style={styles.destinationShade}>
                  <StayzTxt v="h3" color="#FFFFFF" numberOfLines={1}>{place.label}</StayzTxt>

                </View>
              </Pressable>
            ))}
          </ScrollView>
        </StayzSection>

        <StayzSection title="Available by the hour" action={<Pressable accessibilityRole="button" onPress={() => { setMode('hourly'); nav.navigate('Results'); }}><StayzTxt v="small" bold color={colors.brand} cmsKey="stayz.Home.text.d7a8c446069a">See all</StayzTxt></Pressable>} titleKey="stayz.Home.title.1ef9139eef3c">

          {hourly.loading ? <View style={styles.propertyRow}><View style={styles.skeletonCard}><StayzCardSkeleton /></View><View style={styles.skeletonCard}><StayzCardSkeleton /></View></View> : hourly.error ? <StayzErrorView message={hourly.error} onRetry={hourly.reload} /> : hourlySorted.length === 0 ? (
            <StayzStateView icon="time-outline" title="Flexible hourly stays" body="Find a room for a few hours, with availability and times shown before you book." action="Explore hourly stays" onAction={() => { setMode('hourly'); nav.navigate('Results'); }} actionKey="stayz.Home.action.122206fa1ffe" bodyKey="stayz.Home.body.9170fd128d3c" titleKey="stayz.Home.title.a79ca8e8edab" />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.propertyRow}>
              {hourlySorted.slice(0, 8).map(l => <StayzPropertyCard key={l.id} listing={l} search={{ ...search, mode: 'hourly' }} compact onPress={() => nav.navigate('Property', { id: l.id })} />)}
            </ScrollView>
          )}
        </StayzSection>



        <StayzSection title="More stays" action={<Pressable accessibilityRole="button" onPress={() => { setMode('dayuse'); nav.navigate('Results'); }}><StayzTxt v="small" bold color={colors.brand} cmsKey="stayz.Home.text.535fca7cfa35">View stays</StayzTxt></Pressable>} titleKey="stayz.Home.title.e08bdf769bc0">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.offerRow}>
            {specialOffers.map(offer => (
              <Pressable key={offer.tag} accessibilityRole="button" onPress={() => { setMode(offer.mode); nav.navigate('Results'); }} style={[styles.offerCard, { backgroundColor: isDark ? colors.card : offer.tone, borderColor: colors.line, borderWidth: isDark ? 1 : 0 }]}>
                <View style={styles.offerCopy}>
                  <StayzTxt v="caption" color={offer.accent} style={styles.offerTag}>{offer.tag}</StayzTxt>
                  <StayzTxt v="h3" style={{ color: isDark ? colors.text : '#1B2430' }}>{offer.title}</StayzTxt>

                </View>
                <View style={[styles.offerArrow, { backgroundColor: offer.accent }]}><Ionicons name="arrow-forward" size={17} color="#FFFFFF" /></View>
              </Pressable>
            ))}
          </ScrollView>
        </StayzSection>

        <StayzSection title="Recent searches" action={recent.length ? <Pressable accessibilityRole="button" onPress={() => setRecentPlaces([])}><StayzTxt v="small" bold color={colors.brand} cmsKey="stayz.Home.text.83b12c2216ef">Clear</StayzTxt></Pressable> : undefined} titleKey="stayz.Home.title.228c84b5a56e">
          {recent.length ? (
            <View style={styles.recentStack}>
              {recent.map(place => (
                <Pressable key={place.label} accessibilityRole="button" onPress={() => openPlace(place)} style={[styles.recentRow, { backgroundColor: colors.card, borderColor: colors.line }]}>
                  <View style={[styles.recentIcon, { backgroundColor: '#FCEBEC' }]}><Ionicons name="time-outline" size={19} color="#D92D36" /></View>
                  <View style={styles.recentCopy}>
                    <StayzTxt v="h3">{place.label}</StayzTxt>
                    <StayzTxt v="caption" sub>{place.sub} · {search.mode === 'hourly' ? 'Hourly' : search.mode === 'dayuse' ? 'Day use' : search.mode === 'extended' ? 'Extended' : 'Overnight'}</StayzTxt>
                  </View>
                  <Ionicons name="open-outline" size={18} color={colors.sub} />
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={[styles.emptyRecent, { backgroundColor: colors.card, borderColor: colors.line }]}>
              <Ionicons name="time-outline" size={22} color={colors.sub} />
              <View style={styles.recentCopy}>
                <StayzTxt v="h3" cmsKey="stayz.Home.text.3f52e183f934">Your searches will appear here</StayzTxt>
                <StayzTxt v="small" sub cmsKey="stayz.Home.text.70b88decfed7">Choose a destination above to keep it handy for your next visit.</StayzTxt>
              </View>
            </View>
          )}
        </StayzSection>

        <StayzSection title="Available stays" action={<Pressable onPress={() => nav.navigate('Results')} accessibilityRole="button"><StayzTxt v="small" bold color={colors.brand} cmsKey="stayz.Home.text.d7a8c446069a">See all</StayzTxt></Pressable>} titleKey="stayz.Home.title.c42f79fb9523">
          {nearby.loading ? <View style={styles.propertyRow}><View style={styles.skeletonCard}><StayzCardSkeleton /></View><View style={styles.skeletonCard}><StayzCardSkeleton /></View></View> : nearby.error ? <StayzErrorView message={nearby.error} onRetry={nearby.reload} /> : sorted.length === 0 ? (
            <StayzStateView icon="bed-outline" title="No stays available" body="Try another date or stay type." bodyKey="stayz.Home.body.3d3db9a32a0e" titleKey="stayz.Home.title.7b9fe65cdc0f" />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.propertyRow}>
              {sorted.slice(0, 8).map(l => <StayzPropertyCard key={l.id} listing={l} search={search} compact onPress={() => nav.navigate('Property', { id: l.id })} />)}
            </ScrollView>
          )}
        </StayzSection>


      </View>
      <StayzWhereSheet visible={where} onClose={() => setWhere(false)} />
    </StayzScreen>
  );
};

const styles = StyleSheet.create({
  content: { padding: 0, paddingBottom: 120, gap: 0 },
  header: { height: 100, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 16, paddingBottom: 4, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  backButton: { width: 44, height: 44, borderRadius: 15, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  brand: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandCopy: { flex: 1, minWidth: 0, gap: 3 },
  locationLine: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, maxWidth: '100%' },
  brandMark: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#FCEBEC', alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 23, lineHeight: 26, letterSpacing: -0.8 },
  bell: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 7, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: '#D92D36', borderWidth: 2, borderColor: '#FFFFFF' },
  searchWrap: { marginHorizontal: 16, marginTop: 3, marginBottom: 28, minHeight: 66, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchSummaryIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  searchSummaryCopy: { flex: 1, minWidth: 0, gap: 3 },
  sections: { paddingHorizontal: 16, gap: 28 },
  categoryGrid: { gap: 10 },
  categoryTopRow: { flexDirection: 'row', gap: 10 },
  categoryBig: { flex: 1, minHeight: 132, borderRadius: 17, padding: 13, overflow: 'hidden', justifyContent: 'space-between' },
  categoryHotelsCard: { minHeight: 132, borderRadius: 17 },
  categoryBigCopy: { maxWidth: '72%', gap: 5, zIndex: 1 },
  categoryHotelsCopy: { paddingRight: 4 },
  categoryHotelsSubtitle: { color: '#252525' },
  categoryBigTitle: { fontSize: 19, lineHeight: 23 },
  categoryBigPhoto: { position: 'absolute', right: 0, bottom: 0, width: 112, height: 96, borderTopLeftRadius: 24 },
  categoryHotelsPhoto: { width: 157, height: 122, borderTopLeftRadius: 15, borderBottomLeftRadius: 15, borderBottomRightRadius: 15 },
  categoryResortsPhoto: { width: 157, height: 122, borderTopLeftRadius: 15, borderBottomLeftRadius: 15, borderBottomRightRadius: 15 },
  categoryBottomRow: { flexDirection: 'row', gap: 10 },
  categorySmall: { flex: 1, minWidth: 0, minHeight: 130, height: 130, borderRadius: 15, padding: 8, overflow: 'hidden', justifyContent: 'space-between' },
  categorySmallPhoto: { width: '100%', height: 64, borderRadius: 10 },
  categoryApartmentPhoto: { height: 80 },
  categoryVillaPhoto: { height: 90 },
  categorySmallTitle: { lineHeight: 16, minHeight: 32 },
  quickStrip: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginTop: -8 },
  quickItem: { flex: 1, alignItems: 'center', gap: 7, paddingVertical: 7 },
  quickIcon: { width: 43, height: 43, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { textAlign: 'center', minHeight: 30 },
  themeList: { gap: 9 },
  themeRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 11, borderWidth: 1, borderRadius: 15 },
  themeIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  themeCopy: { flex: 1, gap: 3 },
  propertyRow: { flexDirection: 'row', gap: 14, paddingRight: 16 },
  skeletonCard: { width: 250 },
  destinationRow: { gap: 12, paddingRight: 16 },
  destinationCard: { width: 194, height: 150, borderRadius: 24, overflow: 'hidden', backgroundColor: '#E8E8E8' },
  destinationImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  destinationShade: { flex: 1, justifyContent: 'flex-end', padding: 12, backgroundColor: 'rgba(13,19,27,0.44)' },
  discoveryRow: { gap: 12, paddingRight: 16 },
  experienceCard: { width: 276, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  experiencePhoto: { height: 144, width: '100%' },
  experienceBody: { padding: 13, gap: 5 },
  offerRow: { gap: 12, paddingRight: 16 },
  offerCard: { width: 270, borderRadius: 16, padding: 15, minHeight: 126, flexDirection: 'row', alignItems: 'center', gap: 12 },
  offerCopy: { flex: 1, gap: 5 },
  offerTag: { fontSize: 10, letterSpacing: 1, fontWeight: '800' },
  offerArrow: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  recentStack: { gap: 9 },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderRadius: 15, padding: 12 },
  recentIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  recentCopy: { flex: 1, gap: 3 },
  emptyRecent: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderRadius: 15, borderWidth: 1 },
  confidenceCard: { borderWidth: 1, borderRadius: 19, padding: 16, gap: 12 },
  confidenceHeading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  confidenceMark: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#FCEBEC', alignItems: 'center', justifyContent: 'center' },
  confidenceCopy: { flex: 1, gap: 3 },
  confidenceDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#EAE2DE', marginVertical: 1 },
  confidencePoint: { flexDirection: 'row', alignItems: 'center', gap: 9 },
});
