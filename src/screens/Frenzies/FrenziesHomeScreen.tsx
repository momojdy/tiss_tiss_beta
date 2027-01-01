import { ownPracticeProfile } from '../../services/arenaPractice';
import { LinearGradient as BoutShade } from 'expo-linear-gradient';
import BoutPoster from '../../features/frenzies/arena/Poster';
import { Stadium } from '../../features/frenzies/gol/Art';
import { TitatoCover } from '../../features/frenzies/arena/titato/Art';
import { Art as OddArt } from '../../features/frenzies/oddEven/Art';
import Lagoon from '../../features/frenzies/ricochet/Lagoon';
import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { useReducedMotion } from 'react-native-reanimated';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import { PaletteQuickMenu } from '../../shared/featurePalette/PaletteQuickMenu';
import { useFeaturePalette } from '../../shared/featurePalette/useFeaturePalette';
import type { QuickMenuAction, QuickMenuInbox } from '../../shared/quickMenu/menuContract';
import { FrenziesText as Text, FrenziesTitle } from '../../components/frenzies/FrenziesText';
import {bottomNavBackground, bottomNavFrame, bottomNavFullWidthAnchor, bottomNavPadding} from '../../shared/ui/bottomNavigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Modal, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontAwesome6 } from '@expo/vector-icons';
import { MaterialCommunityIcons, MaterialIcons } from '../../components/frenzies/FrenziesLineIcon';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

import { colors, frenziesPalette, sizes, tournamentTiers, TournamentTierKey } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';
import { assets, gameImageFit } from '../../theme/frenziesAssets';
import GradientBox from '../../components/frenzies/GradientBox';
import FrenziesHeader, { FrenziesMenuButton } from '../../components/frenzies/FrenziesHeader';
import HeroBanner from '../../components/frenzies/HeroBanner';
import { supabase } from '../../lib/supabase';

const STREAK_TARGET = 5;
const STREAK_REWARD_POINTS = 100;

const PASS = {
  name: 'Frenzies Pass',
  price: 3.99,
  period: ' /mo',
  cta: 'Get Frenzies Pass',
  benefits: [
    '1 free $1 tournament ticket',
    '1 tournament discount',
    '1 Streak Shield',
    '20 Frenzies Points',
  ],
};

const tx = (size: number, family: string, color: string = colors.textPrimary) => ({
  fontFamily: family,
  fontSize: size,
  lineHeight: size * 1.21,
  color,
  includeFontPadding: false,
});

export function getInitials(name?: string | null): string | null {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return words[0].slice(0, 2).toUpperCase();
}

type Tab = 'Home' | 'Contacts' | 'Battle' | 'Wallet' | 'Profile';
const TabAction = React.createContext<(tab: Tab) => void>(() => {});
type ScreenHandlers = {
  inbox: QuickMenuInbox;
  onQuickMenuAction: (action: Exclude<QuickMenuAction, 'dark'>) => void;
  onTab?: (tab: Tab) => void;
  onBack?: () => void;
  onPlayGame?: (gameId: string) => void;
  onOpenTier?: (tier: TournamentTierKey) => void;
  onGetPass?: () => void;
  onOpenRankings?: () => void;
  onOpenStreakShield?: () => void;
};

function SectionHeader({ title, link, onPress }: { title: string; link: string; onPress?: () => void }) {
  const styles = lightStyles;
  const { colors: palette } = useFrenziesTheme();
  return (
    <View style={styles.sectionRow}>
      <FrenziesTitle style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</FrenziesTitle>
      <Pressable onPress={onPress} style={styles.sectionLink}>
        <Text style={[styles.sectionLinkText, { color: palette.textSecondary }]}>{link}</Text>
        <MaterialIcons name="chevron-right" size={24} color={palette.textSecondary} />
      </Pressable>
    </View>
  );
}

type GameCfg = {
  fit: typeof gameImageFit[keyof typeof gameImageFit];
  artwork: () => React.ReactNode;
  title: string;
  subtitle: string;
  duration: string;
  badgeBg: string;
  durBg: string;
  badgeLeft: number;
  durRight: number;
  titleTop: number;
  titleColor: string;
  subTop: number;
  subColor: string;
  textOpacity: number;
  btnLabel: string;
  btnTop: number;
  btnLeft: number;
  btnBg: string;
  btnText: string;
};

const challenge = {
  btnLabel: 'Challenge',
  btnBg: colors.gameCard.challengeBg,
  btnText: colors.gameCard.challengeText,
};

const cardDefaults = {
  badgeBg: colors.gameCard.badgeRps,
  durBg: colors.gameCard.badgeRpsTime,
  badgeLeft: 6, durRight: 6,
  titleTop: 115, titleColor: colors.white,
  subTop: 138.05, subColor: colors.white, textOpacity: 1,
  btnLabel: 'Play', btnTop: 159, btnLeft: 12.5,
  btnBg: colors.gameCard.playBg, btnText: colors.gameCard.playText,
};

const fullCard = { width: sizes.gameCard.width, height: sizes.gameCard.height, radius: 20, resizeMode: 'cover' } as const;
const thumbnail = (key: keyof typeof gameImageFit) => (
  <Image source={assets[key]} style={{ width: '100%', height: '100%' }} resizeMode={gameImageFit[key].resizeMode} />
);

// One entry per lobby. The carousel and full catalog share the same ordering and artwork.
const catalog = {
  rps: {
    ...cardDefaults, artwork: () => thumbnail('rps'), fit: gameImageFit.rps,
    title: 'Rock Paper Scissors', subtitle: 'Familiar player', duration: '2min',
    titleTop: 115, titleColor: colors.textDark, textOpacity: 0.85,
  },
  lls: {
    ...cardDefaults, ...challenge, artwork: () => thumbnail('lls'), fit: gameImageFit.lls,
    title: 'Load Lock Ship', subtitle: 'Race to load your cargo\nand ship it', duration: '4min',
    titleTop: 103.4, subTop: 123.6, btnTop: 157, btnLeft: 12.375,
  },
  korido: {
    ...cardDefaults, artwork: () => thumbnail('korido'), fit: gameImageFit.korido,
    title: 'Koridò', subtitle: 'Avoid the barricades', duration: '7min',
    badgeBg: colors.gameCard.badgeKorido, durBg: colors.gameCard.badgeKoridoTime,
    badgeLeft: 4, durRight: 4, titleTop: 116.4, titleColor: colors.black,
    subTop: 135.55, subColor: colors.black, textOpacity: 0.85,
  },
  ricochet: {
    ...cardDefaults, ...challenge, artwork: () => <Lagoon card />, fit: fullCard,
    title: 'Ricochet', subtitle: 'Aim from memory', duration: '2min',
  },
  oddEven: {
    ...cardDefaults, artwork: () => <OddArt cover portrait />, fit: fullCard,
    title: 'Odd-even', subtitle: 'Pick your number', duration: '30s',
    titleColor: '#000000', subColor: '#000000', btnLabel: 'Challenge',
  },
  gol: {
    ...cardDefaults, ...challenge, artwork: () => <Stadium poster card />, fit: fullCard,
    title: 'Gòl Gòl', subtitle: 'Penalty duel', duration: '1min',
  },
  bout: {
    ...cardDefaults, titleColor: colors.black, subColor: colors.black, artwork: () => <BoutPoster />, fit: fullCard,
    title: 'Bout Tab', subtitle: 'Knock them off', duration: '3min',
  },
  kwos: {
    ...cardDefaults, fit: fullCard, title: 'Kwòs', subtitle: 'Cross the minefield', duration: '3min',
    artwork: () => <Image source={require('../../features/frenzies/arena/kwos/cover.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />,
  },
  titato: {
    ...cardDefaults, fit: fullCard, title: 'Titato', subtitle: 'Golden Start', duration: '2min',
    artwork: () => <TitatoCover />,
  },
} satisfies Record<string, GameCfg>;
const GAMES = Object.entries(catalog).map(([gameKey, card]) => ({ ...card, gameKey }));

const HOME_GAMES = GAMES.filter(g => g.gameKey !== 'bout').slice(0, 7);

function GameCard({ g, onPlay, grid }: { g: GameCfg & { gameKey: string }; onPlay?: (gameId: string) => void; grid?: boolean }) {
  const { tr } = useFrenziesCopy();
  const { dark, colors: theme } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  const { width: screenWidth } = useWindowDimensions();
  if (grid) {
    const shortCargo = g.gameKey === 'lls' && screenWidth < 380;
    const title = tr(g.title).replace('\n', ' ').replace('- ', '-');
    return (
      <View testID={`game-grid-${g.gameKey}`} style={{ width: '25%', paddingHorizontal: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr(g.btnLabel) + ' · ' + title}
          accessibilityHint={tr(g.subtitle) + ' · ' + tr(g.duration)} onPress={() => onPlay?.(g.gameKey)}>
          <View style={{ width: '100%', aspectRatio: 0.88, borderRadius: 16, overflow: 'hidden', backgroundColor: theme.flow.surface }}>
            {g.gameKey === 'oddEven' ? (
              <View style={{ position: 'absolute', width: '130%', height: '100%', left: '-15%' }}><OddArt cover /></View>
            ) : g.artwork()}
            <View style={{ position: 'absolute', bottom: 5, right: 5, backgroundColor: 'rgba(12,23,17,0.82)',
              borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={tx(10, fonts.medium, '#FFFFFF')}>{tr(g.duration)}</Text>
            </View>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[tx(g.gameKey === 'lls' ? 11 : 12, fonts.regular, theme.textPrimary), { marginTop: 6, textAlign: 'center' }]}>
            {g.gameKey === 'rps' ? 'RPS' : shortCargo ? 'LLS' : title}
          </Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View testID={`game-row-${g.gameKey}`} style={[styles.gameCard, g.gameKey === 'korido' && styles.koridoGameCard]}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: g.fit.width,
          height: g.fit.height,
          borderRadius: g.fit.radius,
          overflow: 'hidden',
        }}
      >
        {g.artwork()}
        {g.gameKey === 'kwos' && (
          <BoutShade colors={['#00332500', '#003325e8', '#003325']} style={{ position: 'absolute', bottom: 0, width: '100%', height: 112 }} />
        )}
        {g.gameKey === 'bout' && (
          <BoutShade colors={['#f4dafa00', '#f4dafaee', '#f1d5fa']} locations={[0, 0.38, 1]}
            style={{ position: 'absolute', bottom: 0, width: '100%', height: 117 }} />
        )}
      </View>
      <View style={[styles.badge, { left: g.badgeLeft, backgroundColor: g.badgeBg }]}>
        <Text style={tx(10, fonts.medium)}>{tr('PvP')}</Text>
      </View>
      <View style={[styles.badge, styles.durBadge, { right: g.durRight, backgroundColor: g.durBg, width: 'auto', minWidth: 30, paddingHorizontal: 2 }]}>
        <MaterialCommunityIcons name="timer-outline" size={11} color={colors.textPrimary} />
        <Text style={[tx(8, fonts.regular), { paddingTop: 2, paddingRight: 2, paddingBottom: 1 }]}>{tr(g.duration)}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[tx(g.gameKey === 'rps' ? 12.5 : 15, fonts.medium, g.titleColor), { position: 'absolute', left: 4, right: 4, top: g.titleTop, opacity: g.textOpacity }]}>{tr(g.title)}</Text>
      <Text style={[tx(11.5, fonts.regular, g.subColor), { position: 'absolute', left: 4, top: g.subTop, opacity: g.textOpacity }]}>{tr(g.subtitle)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={tr(g.btnLabel) + ' · ' + tr(g.title)} onPress={() => onPlay?.(g.gameKey)} style={[styles.gameBtn, { top: g.btnTop, left: g.btnLeft, backgroundColor: g.btnBg }]}>
        <Text style={tx(16, fonts.semibold, g.btnText)}>{tr(g.btnLabel)}</Text>
      </Pressable>
    </View>
  );
}

function StreakCard({ currentStreak, shieldAvailable, shieldOwned, shieldActive, onOpenStreakShield }: { currentStreak: number; shieldAvailable: boolean; shieldOwned: boolean; shieldActive: boolean; onOpenStreakShield?: () => void }) {
  const { tr } = useFrenziesCopy();
  const styles = lightStyles;
  const streak = Math.max(0, currentStreak);
  const progress = Math.min(streak / STREAK_TARGET, 1);
  const winsNeeded = Math.max(STREAK_TARGET - streak, 0);
  const streakText = streak >= STREAK_TARGET
    ? tr('Streak target reached')
    : tr(winsNeeded === 1 ? '1 more win to earn {points} Frenzies Points' : '{count} more wins to earn {points} Frenzies Points',
      { count: winsNeeded, points: STREAK_REWARD_POINTS });
  const shieldText = shieldActive
    ? 'Streak Shield active — next match protected'
    : shieldOwned
      ? 'Streak Shield ready — use anytime'
      : shieldAvailable
        ? 'Streak Shield available'
        : 'Streak Shield unavailable';

  return (
    <View style={{ paddingHorizontal: 18, paddingTop: 20 }}>
      <GradientBox gradient={colors.streak.gradient} style={[styles.streakCard, { height: 'auto', minHeight: sizes.streakHeight, paddingBottom: 12 }]}>
        <View style={styles.streakTop}>
          <View style={styles.flameBadge}>
            <MaterialCommunityIcons name="fire" size={20} color={colors.streak.flameIcon} />
          </View>
          <View style={styles.streakCopy}>
            <Text style={[tx(16, fonts.bold), { marginLeft: 11, marginTop: 0 }]}>{streak === 1 ? tr('1 win streak') : tr('{count} win streak', { count: streak })}</Text>
            <Text style={[tx(12, fonts.regular, colors.streak.subtext), { marginLeft: 11, marginTop: 3 }]}>
              {streakText}
            </Text>
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <View style={styles.shieldRow}>
          <View style={styles.shieldCopy}>
            <MaterialCommunityIcons name="shield-check-outline" size={19} color={colors.textPrimary} />
            <Text style={[tx(11, fonts.regular, colors.streak.subtext), { marginLeft: 7, flexShrink: 1 }]}>
              {shieldAvailable && !shieldOwned && !shieldActive ? (
                <>
                  <Text>{tr('Streak Shield available')}</Text>{'\n'}
                  <Text>{tr('Get and protect your wins')}</Text>{'\n'}
                  <Text>{tr('Before an eligible match')}</Text>
                </>
              ) : (
                tr(shieldText)
              )}
            </Text>
          </View>
          <Pressable onPress={onOpenStreakShield} style={[styles.shieldPill, !shieldAvailable && !shieldOwned && !shieldActive && { opacity: 0.55 }]}>
            <Text style={tx(10, fonts.bold, colors.textPrimary)}>{tr('Streak Shield')}</Text>
          </Pressable>
        </View>
      </GradientBox>
    </View>
  );
}
type RankEntry = {
  rank: number;
  name: string;
  wins: number;
  photoUrl?: string;
  isTop?: boolean;
  isYou?: boolean;
};

const RANK_H = sizes.rankingsHeight;
const RANK_VIEWPORT = RANK_H - 2;
const r = colors.rankings;

function Avatar({ e }: { e: RankEntry }) {
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  const initials = e.name ? getInitials(e.name) : null;
  const circle = (
    <View style={styles.avatar}>
      {e.photoUrl ? <Image source={{ uri: e.photoUrl }} style={{ width: 30, height: 30 }} /> : initials ? <Text style={tx(11, fonts.bold, theme.rankings.avatarText)}>{initials}</Text> : <MaterialIcons name="person" size={15} color={theme.rankings.avatarText} />}
    </View>
  );
  if (!e.isYou) return circle;
  return <View style={styles.avatarRing}>{circle}</View>;
}

function RankRowContent({ e }: { e: RankEntry }) {
  const { tr, number } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  return (
    <>
      <View style={{ width: 22 }}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[tx(13, fonts.bold, e.isTop ? theme.rankings.rankTop : theme.rankings.rankMuted), { textAlign: 'center' }]}>{e.rank}</Text></View>
      <View style={{ width: 11 }} />
      <Avatar e={e} />
      <View style={{ width: 11 }} />
      <Text numberOfLines={1} style={[tx(13, fonts.semibold, theme.rankings.text), { flex: 1 }]}>{e.name || tr('You')}</Text>
      <View style={styles.flamePill}><MaterialIcons name="local-fire-department" size={12} color={theme.rankings.flamePillText} /><Text style={[tx(11.5, fonts.bold, theme.rankings.flamePillText), { marginLeft: 4 }]}>{number(e.wins)}</Text></View>
    </>
  );
}

function RankingsCard({ entries }: { entries: RankEntry[] }) {
  const { tr } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  const scrollY = useRef(0);
  const youLayout = useRef<{ y: number; h: number } | null>(null);
  const [showPinned, setShowPinned] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const check = useCallback(() => {
    const l = youLayout.current;
    if (!l) return;
    const top = l.y - scrollY.current;
    const bottom = top + l.h;
    const visible = bottom > 0 && top < RANK_VIEWPORT;
    setShowPinned(!visible);
  }, []);
  useEffect(() => {
    Animated.timing(anim, { toValue: showPinned ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [showPinned, anim]);
  const onScroll = (ev: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = ev.nativeEvent.contentOffset.y;
    check();
  };
  const hasClimbedPlayers = entries.some((x) => x.wins > 0);
  const currentUser = entries.find((x) => x.isYou);
  const displayEntries = hasClimbedPlayers
    ? entries
    : [currentUser ?? { rank: 1, name: '', wins: 0, isYou: true }];
  const you = displayEntries.find((x) => x.isYou);
  const hasOtherPlayers = hasClimbedPlayers;
  return (
    <View style={styles.rankCard}>
      <ScrollView style={{ height: RANK_VIEWPORT }} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 4 }} onScroll={onScroll} scrollEventThrottle={16} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {displayEntries.map((e, i) => (
          <View key={e.rank} onLayout={e.isYou ? (ev) => { youLayout.current = { y: ev.nativeEvent.layout.y, h: ev.nativeEvent.layout.height }; check(); } : undefined} style={[styles.rankRow, e.isYou && { marginHorizontal: -14, paddingHorizontal: 14, backgroundColor: theme.rankings.youTint }, i !== displayEntries.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.rankings.rowBorder }]}>
            <RankRowContent e={e} />
          </View>
        ))}
        {!hasOtherPlayers && (
          <View style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 26 }}>
            <Text style={[tx(14, fonts.regular, theme.textSecondary), { textAlign: 'center' }]}>{tr('Be the first to climb the leaderboard')}</Text>
          </View>
        )}
      </ScrollView>
      {you && (
        <Animated.View pointerEvents={showPinned ? 'auto' : 'none'} style={[styles.pinned, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }] }]}>
          <RankRowContent e={{ ...you, isTop: false }} />
        </Animated.View>
      )}
    </View>
  );
}

type TierCfg = {
  key: TournamentTierKey;
  label: string;
  labelSize: number;
  fee: number;
  pool: number;
  active: number;
  joined: number;
  capacity: number;
  width: number;
};

const TIERS: TierCfg[] = [
  { key: 't1', label: 'Entry fee', labelSize: 15, fee: 1, pool: 32, active: 0, joined: 0, capacity: 32, width: 150 },
  { key: 't5', label: 'Entry fee', labelSize: 15, fee: 5, pool: 160, active: 0, joined: 0, capacity: 32, width: 150 },
  { key: 't20', label: 'Entry fee', labelSize: 14, fee: 20, pool: 640, active: 0, joined: 0, capacity: 32, width: 150 },
  { key: 't50', label: 'Entry fee', labelSize: 15, fee: 50, pool: 1600, active: 0, joined: 0, capacity: 32, width: 150 },
  { key: 't100', label: 'Entry fee', labelSize: 15, fee: 100, pool: 3200, active: 0, joined: 0, capacity: 32, width: 150 },
  { key: 'ultimate', label: 'ULTIMATE', labelSize: 15, fee: 500, pool: 16000, active: 0, joined: 0, capacity: 32, width: 150 },
];

function TournamentCard({ t, first, onOpen }: { t: TierCfg; first: boolean; onOpen?: (tier: TournamentTierKey) => void }) {
  const { tr, usd } = useFrenziesCopy();
  const styles = lightStyles;
  const th = tournamentTiers[t.key];
  const progress = t.capacity > 0 ? Math.max(0.01, Math.min(t.joined / t.capacity, 1)) : 0;
  const isUlt = t.key === 'ultimate';
  const matchBlink = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (t.active <= 0) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(matchBlink, { toValue: 0.25, duration: 550, useNativeDriver: true }),
      Animated.timing(matchBlink, { toValue: 1, duration: 550, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [t.active, matchBlink]);
  return (
    <Pressable onPress={() => onOpen?.(t.key)} style={{ marginLeft: first ? 18 : 15 }}>
      <GradientBox gradient={th.gradient} style={{ width: 150, height: 170, borderRadius: sizes.tournamentCard.radius, overflow: 'hidden', opacity: isUlt ? 1 : 0.9 }}>
        {!isUlt && (
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: sizes.tournamentCard.radius }} />
        )}
        <View style={{ paddingLeft: 10, paddingTop: 10, opacity: isUlt ? 0.9 : 1 }}>
          <Text style={tx(14, isUlt ? fonts.semibold : fonts.medium, th.text)}>{tr(t.label)}</Text>
          <Text style={[tx(16, fonts.bold, th.text), { marginTop: 2 }]}>{usd(t.fee)}</Text>
          <Text style={[tx(14, fonts.medium, th.text), { marginTop: 12 }]}>{tr('Prize pool')}</Text>
          <Text style={[tx(15, fonts.semibold, th.text), { marginTop: 2 }]}>{usd(t.pool)}</Text>
          <View style={{ height: 15, justifyContent: 'flex-start', marginTop: 8 }}>
            {t.active > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={tx(11.5, fonts.regular, th.text)}>{'\u2022'} </Text>
                <Animated.Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[tx(11.5, fonts.regular, th.text), { opacity: matchBlink, flexShrink: 1 }]}>
                  {t.active === 1 ? tr('1 match in progress') : tr('{count} matches in progress', { count: t.active })}
                </Animated.Text>
              </View>
            )}
          </View>
          <Text style={[tx(11.5, fonts.medium, th.text), { marginTop: 0, paddingTop: 6 }]}>{tr('{joined}/{capacity} joined', { joined: t.joined, capacity: t.capacity })}</Text>
          <View style={[styles.tBarTrack, { backgroundColor: th.track }]}><View style={{ width: `${progress * 100}%`, height: 6, borderRadius: 5, backgroundColor: th.text }} /></View>
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, width: 60, height: 60, borderBottomLeftRadius: 32, backgroundColor: colors.white, opacity: th.shapeOpacity }} />
      </GradientBox>
    </Pressable>
  );
}

function PassCard({ onGetPass }: { onGetPass?: () => void }) {
  const { tr, usd } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  const p = theme.pass;
  return (
    <View style={{ paddingHorizontal: 18, paddingTop: 20 }}>
      <View style={[styles.passCard, { backgroundColor: p.bg, borderColor: p.border }]}>
        <View style={styles.passTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><MaterialCommunityIcons name="diamond-outline" size={16} color={theme.textPrimary} /><Text style={[tx(14.5, fonts.bold, theme.textPrimary), { marginLeft: 8 }]}>{PASS.name}</Text></View>
          <Text style={tx(14, fonts.bold, theme.textPrimary)}>{usd(PASS.price, 2)}<Text style={tx(11, fonts.medium, p.muted)}>{tr(PASS.period)}</Text></Text>
        </View>
        <View style={styles.passGrid}>{PASS.benefits.map((b) => <Text key={b} style={[tx(11.5, fonts.regular, theme.textSecondary), styles.passBenefit]}>{tr(b)}</Text>)}</View>
        <Pressable onPress={onGetPass} style={[styles.passCta, { backgroundColor: p.cta }]}><Text style={tx(13, fonts.bold, p.ctaText)}>{tr(PASS.cta)}</Text></Pressable>
      </View>
    </View>
  );
}

function NavItem({ icon, label, height, justify, padBottom = 0, padLeft = 0 }: { icon: React.ReactNode; label: Tab; height: number; justify: 'space-between' | 'center' | 'flex-end'; padBottom?: number; padLeft?: number }) {
  const { tr } = useFrenziesCopy();
  const { colors: theme } = useFrenziesTheme();
  const select = React.useContext(TabAction);
  return <Pressable accessibilityRole="button" onPress={() => select(label)} style={{ width: 70, flexShrink: 1, height, alignItems: 'center', justifyContent: justify, paddingLeft: label === 'Wallet' ? 0 : padLeft }}>{React.isValidElement(icon) && label !== tr('Battle') ? React.cloneElement(icon as React.ReactElement<any>, { style: [((icon as React.ReactElement<any>).props as any).style, { marginTop: 5 }] }) : icon}<Text style={[tx(11, fonts.medium, theme.textPrimary), { marginTop: 6, marginBottom: padBottom, paddingTop: 4 }]}>{tr(label)}</Text></Pressable>;
}

function BottomNav() {
  const { colors: theme, dark } = useFrenziesTheme();
  const styles = dark ? darkStyles : lightStyles;
  const inactive = theme.nav.inactive;
  const battleMotion = useRef(new Animated.Value(0)).current;
  const glareMotion = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const motion = Animated.loop(
      Animated.sequence([
        Animated.delay(1600),
        Animated.timing(battleMotion, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(battleMotion, { toValue: -1, duration: 220, useNativeDriver: true }),
        Animated.timing(battleMotion, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.delay(900),
      ])
    );
    const glare = Animated.loop(
      Animated.sequence([
        Animated.delay(1800),
        Animated.timing(glareMotion, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(glareMotion, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(1800),
      ])
    );
    motion.start();
    glare.start();
    return () => {
      motion.stop();
      glare.stop();
    };
  }, [battleMotion, glareMotion]);

  const battleRotate = battleMotion.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['6deg', '0deg', '-6deg'],
  });
  const glareTranslate = glareMotion.interpolate({
    inputRange: [0, 1],
    outputRange: [-58, 58],
  });

  return (
    <View style={styles.navOuter}>
      <View style={styles.navBar}>
        <NavItem label="Home" height={50} justify="space-between" icon={<MaterialCommunityIcons name="home-outline" size={24} color="#B3DF4B" />} />
        <NavItem label="Contacts" height={50} justify="space-between" icon={<MaterialCommunityIcons name="contacts-outline" size={24} color={inactive} />} />
        <NavItem
          label="Battle"
          height={80}
          justify="flex-end"
          padBottom={13}
          icon={
            <View style={styles.battleIconWrap}>
              <Animated.View style={{ transform: [{ rotate: battleRotate }] }}>
                <FontAwesome6 name="battle-net" brand size={52} color="#EE6B2E" />
              </Animated.View>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.battleGlare,
                  { transform: [{ translateX: glareTranslate }, { rotate: '-20deg' }] },
                ]}
              />
            </View>
          }
        />
        <NavItem label="Wallet" height={50} justify="center" padLeft={0} icon={<MaterialCommunityIcons name="wallet-outline" size={24} color={inactive} />} />
        <NavItem label="Profile" height={50} justify="flex-end" icon={<MaterialIcons name="tag-faces" size={24} color={inactive} />} />
      </View>
    </View>
  );
}

export function FrenziesHomeScreen({ inbox, onQuickMenuAction, onBack, onTab, onPlayGame, onOpenTier, onGetPass, onOpenRankings, onOpenStreakShield }: ScreenHandlers) {
  const { tr } = useFrenziesCopy();
  const [menuOpen, setMenuOpen] = useState(false);
  const { colors: theme, dark, toggle } = useFrenziesTheme();
  const palette = useFeaturePalette('frenzies', dark);
  const reducedMotion = useReducedMotion();
  const [points, setPoints] = useState<number | null>(null);
  const page = useRef<ScrollView>(null);
  const games = useRef<ScrollView>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const { bottom } = useSafeAreaInsets();
  const [currentStreak, setCurrentStreak] = useState(0);
  const [shieldAvailable, setShieldAvailable] = useState(false);
  const [shieldOwned, setShieldOwned] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);
  const [rankingEntries, setRankingEntries] = useState<RankEntry[]>([]);
  const [tournamentData, setTournamentData] = useState<TierCfg[]>(TIERS);
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from('frenzies_player_stats')
        .select('lifetime_points, current_win_streak, streak_shield_available, streak_shield_owned, streak_shield_active')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        console.error('[FrenziesHomeScreen] Failed to load Frenzies stats:', error);
        return;
      }

      if (!mounted) return;

      setPoints(data?.lifetime_points ?? 0);
      setCurrentStreak(data?.current_win_streak ?? 0);
      setShieldOwned(data?.streak_shield_owned ?? false);
      setShieldActive(data?.streak_shield_active ?? false);

      setShieldAvailable(Boolean(data?.streak_shield_available));
    };
    const loadTournaments = async () => {
      const { data, error } = await supabase.rpc('frenzies_get_tournaments');
      if (error || !mounted) return;
      const rows = (data ?? []) as Array<{ tier_key: TournamentTierKey; entry_fee: number; prize_pool: number; capacity: number; joined: number; active_matches: number }>;
      const byTier = new Map(rows.map((row) => [row.tier_key, row]));
      setTournamentData(TIERS.map((fallback) => {
        const row = byTier.get(fallback.key);
        if (!row || Number(row.capacity) !== 32) return fallback;
        return {
          ...fallback,
          fee: Number(row.entry_fee),
          pool: Number(row.prize_pool),
          capacity: row.capacity,
          joined: row.joined,
          active: row.active_matches,
        };
      }));
    };

    const loadLeaderboard = async () => {
      const { data, error } = await supabase.rpc('frenzies_get_leaderboard');
      if (error) {
        console.error('[FrenziesHomeScreen] Failed to load Frenzies leaderboard:', error);
        return;
      }
      if (!mounted) return;
      const rows = (data ?? []) as Array<{ rank: number; name: string; wins: number; lifetime_points: number; avatar_url: string | null; is_you: boolean }>;
      if (!rows.length) {
        const profile = await ownPracticeProfile();
        if (mounted) setRankingEntries([{ name: profile?.name || '', photoUrl: profile?.avatar ?? undefined,
          isYou: true, rank: 1, wins: 0 }]);
        return;
      }
      const leaderboardRows = rows;
      setRankingEntries(leaderboardRows.map((row) => ({ rank: row.rank, name: row.name, wins: row.wins ?? 0, photoUrl: row.avatar_url ?? undefined, isYou: row.is_you, isTop: row.rank <= 3 })));
    };

    load();
    loadLeaderboard();
    loadTournaments();
    return () => { mounted = false; };
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: theme.pageBg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <ScrollView testID="frenzies-page" ref={page} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 105 }}>
        <FrenziesHeader variant="home" points={points} onBack={onBack} theme={theme} />
        <HeroBanner />
        <View style={{ paddingTop: 18 }}><SectionHeader title={tr('Play now')} link={tr('View all')} onPress={() => setCatalogOpen(true)} /></View>
        <ScrollView ref={games} horizontal showsHorizontalScrollIndicator={false}>{HOME_GAMES.map((g) => <GameCard key={g.gameKey} g={g} onPlay={onPlayGame} />)}</ScrollView>
        <StreakCard currentStreak={currentStreak} shieldAvailable={shieldAvailable} shieldOwned={shieldOwned} shieldActive={shieldActive} onOpenStreakShield={onOpenStreakShield} />
        <View style={{ paddingTop: 18 }}><SectionHeader title={tr('Rankings')} link={tr('See more')} onPress={onOpenRankings} /></View>
        <View style={{ marginHorizontal: 10, marginTop: 13, height: RANK_H }}><RankingsCard entries={rankingEntries} /></View>
        <View style={{ paddingTop: 18 }}><SectionHeader title={tr('Tournaments')} link={tr('Compete')} onPress={() => onOpenTier?.(TIERS[0].key)} /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>{tournamentData.map((t, i) => <TournamentCard key={t.key} t={t} first={i === 0} onOpen={onOpenTier} />)}</ScrollView>
        <PassCard onGetPass={onGetPass} />
      </ScrollView>
      {catalogOpen && (
        <Modal visible animationType={reducedMotion ? 'none' : 'slide'} onRequestClose={() => setCatalogOpen(false)}>
          <ScrollView testID="frenzies-catalog" style={{ backgroundColor: theme.pageBg }}
            contentContainerStyle={{ paddingBottom: bottom + 24 }}>
            <FrenziesHeader title={tr('All games')} points={points} onBack={() => setCatalogOpen(false)} theme={theme} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: '100%', maxWidth: 680, alignSelf: 'center', rowGap: 16, paddingTop: 18, paddingHorizontal: 10 }}>
              {GAMES.map(g => (
                <GameCard key={g.gameKey} grid g={g} onPlay={key => {
                  setCatalogOpen(false);
                  onPlayGame?.(key);
                }} />
              ))}
            </View>
          </ScrollView>
        </Modal>
      )}
      <TabAction.Provider value={tab => {
        if (tab === 'Home' || tab === 'Battle') {
          page.current?.scrollTo({ y: tab === 'Home' ? 0 : 100 });
          games.current?.scrollTo({ x: 0 });
        } else onTab?.(tab);
      }}>
        <BottomNav />
      </TabAction.Provider>
      <FrenziesMenuButton onPress={() => setMenuOpen(true)} />
      <PaletteQuickMenu translate={tr}
        testPrefix="frenzies" visible={menuOpen} close={() => setMenuOpen(false)}
        onAction={action => {
          if (action === 'dark') void toggle();
          else onQuickMenuAction(action);
        }}
        p={{
          paper: theme.pageBg, ink: theme.textPrimary, teal: theme.flow.action,
          line: theme.flow.border, muted: theme.textSecondary, plaque: theme.flow.surface,
          fontFamily: fonts.regular,
        }}
        palette={palette} inbox={inbox} dark={dark} reducedMotion={reducedMotion} regularTypography
      />
    </View>
  );
}

export default function App(props: ScreenHandlers) {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <FrenziesHomeScreen {...props} />
    </SafeAreaProvider>
  );
}

const lightStyles = StyleSheet.create({
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { marginLeft: 18 },
  sectionLink: { flexDirection: 'row', alignItems: 'center', marginRight: 10 },
  sectionLinkText: tx(14, fonts.regular, colors.textSecondary),
  gameCard: { width: sizes.gameCard.width, height: sizes.gameCard.height, marginLeft: sizes.gameCard.gap, marginTop: 16, backgroundColor: colors.white },
  koridoGameCard: { borderWidth: 0.5, borderColor: '#D9DDE2', borderRadius: 20 },
  badge: { position: 'absolute', top: 6, width: 30, height: 15, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  durBadge: { flexDirection: 'row', justifyContent: 'flex-start' },
  gameBtn: { position: 'absolute', width: 125, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', opacity: 0.9 },
  streakCard: { height: sizes.streakHeight, borderRadius: sizes.streakRadius, overflow: 'hidden' },
  flameBadge: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.streak.flameBadgeBg, alignItems: 'center', justifyContent: 'center' },
  streakTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingTop: 15 },
  streakCopy: { flex: 1 },
  progressTrack: { height: 10, borderRadius: 4, marginHorizontal: 15, marginTop: 15, backgroundColor: colors.streak.progressTrack, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: colors.streak.progressFill },
  shieldRow: { marginTop: 13, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shieldCopy: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  shieldPill: { marginLeft: 8, width: 100, height: 30, borderRadius: 18, backgroundColor: colors.streak.shieldPill, alignItems: 'center', justifyContent: 'center' },
  rankCard: { flex: 1, backgroundColor: r.cardBg, borderRadius: sizes.rankingsRadius, borderWidth: 0.5, borderColor: r.cardBorder, overflow: 'hidden' },
  rankRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: r.avatarBg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarRing: { width: 37, height: 37, borderRadius: 18.5, borderWidth: StyleSheet.hairlineWidth, borderColor: r.youRing, alignItems: 'center', justifyContent: 'center' },
  flamePill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: r.flamePillBg },
  pinned: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: r.cardBg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: r.cardBorder, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 20, shadowOffset: { width: 0, height: -8 } },
  tBarTrack: { marginTop: 5, marginLeft: 0, marginRight: 6, width: 'auto', height: 6, borderRadius: 5, overflow: 'hidden' },
  passCard: { borderRadius: 20, borderWidth: 0.5, padding: 16 },
  passTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  passGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14 },
  passBenefit: { width: '50%', paddingRight: 10, marginBottom: 8 },
  passCta: { borderRadius: 12, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' },
  navBar: { width: '100%', ...bottomNavFrame, backgroundColor: bottomNavBackground(), borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.55)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', elevation: 5, shadowColor: '#000', shadowOpacity: 0.13, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } },
  navOuter: { ...bottomNavFullWidthAnchor, ...bottomNavPadding },
  battleIconWrap: { width: 58, height: 55, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  battleGlare: { position: 'absolute', top: -12, left: 0, width: 10, height: 80, backgroundColor: 'rgba(255,255,255,0.55)' },
});

const night = frenziesPalette(true);
const darkStyles = {
  ...lightStyles,
  gameCard: { ...lightStyles.gameCard, backgroundColor: night.pageBg },
  koridoGameCard: { ...lightStyles.koridoGameCard, backgroundColor: colors.white, borderColor: night.flow.border },
  rankCard: { ...lightStyles.rankCard, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  pinned: { ...lightStyles.pinned, backgroundColor: night.flow.surface, borderColor: night.flow.border, borderTopColor: night.flow.border },
  navBar: { ...lightStyles.navBar, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  avatar: { ...lightStyles.avatar, backgroundColor: night.rankings.avatarBg },
};
