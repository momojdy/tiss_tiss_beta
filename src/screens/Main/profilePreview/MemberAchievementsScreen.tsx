import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Empty, Glyph, Header, Pill, type Palette } from './profilePrimitives';
import { achievementTarget, type Achievement } from './useMemberAchievements';

export function MemberAchievementsScreen({ c, earned, target = achievementTarget, catalog, unavailable, back, retry }: {
  c: Palette;
  earned?: number;
  target?: number;
  catalog?: Achievement[] | null;
  unavailable: boolean;
  back: () => void;
  retry: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: c.bg }} testID="member-achievements-screen">
    <Header title="Achievements" c={c} back={back} />
    <FlatList
      data={catalog ?? []}
      keyExtractor={item => String(item.slot)}
      contentContainerStyle={{ padding: 14, paddingBottom: bottom + 14, gap: 8 }}
      ListHeaderComponent={<Text style={{ color: c.ink, fontSize: 20, fontWeight: '600', marginVertical: 8 }}>
        {earned ?? '—'} / {target} earned
      </Text>}
      ListEmptyComponent={unavailable ? <View style={{ gap: 8, alignItems: 'flex-start' }}>
        <Text style={{ color: c.muted }}>Achievements are unavailable.</Text>
        <Pill c={c} label="Try again" onPress={retry} />
      </View> : catalog ? <Empty c={c} text="Achievements haven’t launched yet." /> :
        <ActivityIndicator accessibilityLabel="Loading achievements" color={c.accent} />}
      renderItem={({ item }) => <View style={{ backgroundColor: c.surface, borderRadius: 10, padding: 12, gap: 10, flexDirection: 'row' }}>
        <Glyph name="award" color={item.earned_at ? c.accent : c.muted} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: c.ink, fontWeight: '600' }}>{item.title}</Text>
          <Text style={{ color: c.muted }}>{item.criteria}</Text>
        </View>
        <Text style={{ color: item.earned_at ? c.accent : c.muted }}>{item.earned_at ? 'Earned' : 'Locked'}</Text>
      </View>}
    />
  </View>;
}
