import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, type LayoutChangeEvent } from 'react-native';
import { Icon } from '../../features/Goodies/components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { supabase } from '../../lib/supabase';
import { useWantissLanguage } from '../../lib/wantissLanguage';
import { useCommerceTheme } from '../../shared/appearance/commerceStyles';

type Visibility = 'public' | 'friends' | 'private';
type Prefs = {
  discover_phone: boolean;
  discover_wantiss_id: boolean;
  discover_email: boolean;
  discover_qr: boolean;
  show_last_seen: boolean;
  show_read_receipts: boolean;
  moments_visibility: Visibility;
  membership_visibility: 'public' | 'private';
  show_wishes_granted?: boolean;
  show_wishes_came_true?: boolean;
  show_received_gift_items?: boolean;
  show_granted_gift_items?: boolean;
  show_profile_on_goodies_reviews?: boolean;
  allow_group_invites?: boolean;
  share_gender?: boolean;
  share_birthday?: boolean;
};
type PrefKey = keyof Prefs;
type ChoiceKey = 'moments_visibility' | 'membership_visibility';
type PrivacySection = 'membership' | 'gifts' | 'messages';
const personalFields = {
  share_gender: ['profile_gender', 'profile_gender_shared_label'],
  share_birthday: ['profile_birth_date', 'profile_birthday_shared_date'],
} as const;
type PersonalKey = keyof typeof personalFields;
type PersonalProfile = Record<(typeof personalFields)[PersonalKey][number], string | null>;
const personalKeys = Object.keys(personalFields) as PersonalKey[];
const personalColumns = 'profile_gender,profile_gender_shared_label,profile_birth_date,profile_birthday_shared_date';

const defaults: Prefs = {
  discover_phone: true,
  discover_wantiss_id: true,
  discover_email: true,
  discover_qr: true,
  show_last_seen: false,
  show_read_receipts: true,
  moments_visibility: 'friends',
  membership_visibility: 'private',
};
const wishCounts = { show_wishes_granted: true, show_wishes_came_true: true };
const giftDetails = { show_received_gift_items: false, show_granted_gift_items: false };
const reviewProfiles = { show_profile_on_goodies_reviews: false };
const fields = Object.keys(defaults).join(',') + ',membership_visibility_confirmed';

export default function ProfilePrivacyScreen({ onBack, initialSection }: {
  onBack: () => void; initialSection?: PrivacySection;
}) {
  const { styles, colors, dark } = useCommerceTheme(lightStyles, {
    ink: '#111111', muted: '#8D8997', accent: '#BF008E', line: '#E9E7EB', pink: '#E9B5DD', surface: '#FFFFFF',
  });
  const { t } = useWantissLanguage();
  const insets = useSafeAreaInsets();
  const [saved, setSaved] = useState<Prefs>();
  const [personal, setPersonal] = useState<PersonalProfile>();
  const [draft, setDraft] = useState<Partial<Prefs>>({});
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const account = useRef<string | undefined>(undefined);
  const scroll = useRef<ScrollView>(null);
  const positioned = useRef(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Sign in to manage permissions');
        const read = (selection: string) => supabase.from('user_profile_visibility')
          .select(selection).eq('user_id', user.id).maybeSingle();
        const optional = async (values: typeof wishCounts | typeof giftDetails | typeof reviewProfiles) => {
          const keys = Object.keys(values);
          const { data, error } = await read(keys.join(','));
          if (error && ['42703', 'PGRST204'].includes(error.code) && keys.some(key => error.message.includes(key))) return {};
          if (error) throw error;
          return { ...values, ...(data as Partial<Prefs> | null) };
        };
        const [profile, counts, gifts, reviews, detail, invites] = await Promise.all([
          read(fields), optional(wishCounts), optional(giftDetails), optional(reviewProfiles),
          supabase.from('profiles').select(personalColumns).eq('id', user.id).maybeSingle(),
          supabase.from('message_preferences').select('allow_group_invites').eq('user_id', user.id).maybeSingle(),
        ]);
        if (profile.error) throw profile.error;
        if (!active) return;
        const data = profile.data as (Partial<Prefs> & { membership_visibility_confirmed?: boolean }) | null;
        const prefs = { ...defaults, ...counts, ...gifts, ...reviews };
        const profileValues = Object.fromEntries(Object.keys(defaults)
          .filter(key => data?.[key as PrefKey] != null)
          .map(key => [key, data?.[key as PrefKey]]));
        const details = detail.error ? undefined : (detail.data as PersonalProfile | null) ?? undefined;
        const personalPrefs = Object.fromEntries(personalKeys.flatMap(key => {
          const [value, consent] = personalFields[key];
          return details?.[value] ? [[key, details[value] === details[consent]]] : [];
        }));
        account.current = user.id;
        setPersonal(details);
        setSaved({ ...prefs, ...profileValues, ...personalPrefs,
          allow_group_invites: invites.error ? undefined : invites.data?.allow_group_invites ?? true,
          membership_visibility: data?.membership_visibility_confirmed && data.membership_visibility === 'public' ? 'public' : 'private' });
      } catch {
        if (active) setLoadFailed(true);
      }
    })();
    return () => { active = false; };
  }, [revision]);

  const prefs = { ...saved, ...draft };
  const update = <K extends PrefKey>(key: K, value: Prefs[K]) => setDraft(previous => {
    const next = { ...previous };
    if (saved?.[key] === value) delete next[key];
    else next[key] = value;
    return next;
  });

  const save = async () => {
    if (saving || !saved || Object.keys(draft).length === 0) return;
    setSaving(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user || user.id !== account.current) throw new Error('Sign in again');
      const { share_gender, share_birthday, allow_group_invites, ...visibility } = draft;
      const committed: Partial<Prefs> = {};
      const writes: Promise<unknown>[] = [];
      if (Object.keys(visibility).length) writes.push((async () => {
        const { error } = await supabase.from('user_profile_visibility').upsert({
          ...visibility,
          ...(visibility.membership_visibility ? { membership_visibility_confirmed: true } : {}),
          user_id: user.id, updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id', defaultToNull: false });
        if (error) throw error;
        Object.assign(committed, visibility);
        if (visibility.show_last_seen === true) await supabase.rpc('wantiss_message_heartbeat');
      })());
      if (allow_group_invites !== undefined) writes.push((async () => {
        const { error } = await supabase.from('message_preferences').upsert({
          user_id: user.id, allow_group_invites, updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id', defaultToNull: false });
        if (error) throw error;
        committed.allow_group_invites = allow_group_invites;
      })());
      if (share_gender !== undefined || share_birthday !== undefined) writes.push((async () => {
        if (!personal) throw new Error('Profile unavailable');
        const values = { share_gender, share_birthday };
        const changed = personalKeys.filter(key => values[key] !== undefined);
        const update = Object.fromEntries(changed.map(key => {
          const [value, consent] = personalFields[key];
          return [consent, values[key] ? personal[value] : null];
        }));
        let query = supabase.from('profiles').update(update).eq('id', user.id);
        for (const key of changed) {
          const [value, consent] = personalFields[key];
          const original = personal[value];
          if (!original) throw new Error('Profile detail unavailable');
          query = query.eq(value, original);
          const originalConsent = personal[consent];
          query = originalConsent == null ? query.is(consent, null) : query.eq(consent, originalConsent);
        }
        const { data, error } = await query.select(personalColumns).maybeSingle();
        if (error || !data) throw new Error('Profile changed. Reopen Privacy & Permissions and try again.');
        const updated = data as PersonalProfile;
        setPersonal(updated);
        for (const key of changed) {
          const [value, consent] = personalFields[key];
          const isShared = !!updated[value] && updated[value] === updated[consent];
          if (isShared === values[key]) committed[key] = isShared;
        }
      })());
      const results = await Promise.allSettled(writes);
      setSaved({ ...saved, ...committed });
      setDraft(current => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in committed))));
      if (results.some(result => result.status === 'rejected') || Object.keys(committed).length !== Object.keys(draft).length) {
        Alert.alert(t('Some settings could not be saved'), t('Reopen Privacy & Permissions and try again.'));
      } else {
        Alert.alert(t('Saved'), t('Your permissions have been updated.'));
      }
    } catch {
      Alert.alert(t('Could not save'), t('Try again'));
    } finally {
      setSaving(false);
    }
  };

  const position = useCallback((section: PrivacySection, event: LayoutChangeEvent) => {
    if (section !== initialSection || positioned.current) return;
    const { y } = event.nativeEvent.layout;
    positioned.current = true;
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, y - 8), animated: false }));
  }, [initialSection]);

  const toggle = (key: Exclude<PrefKey, ChoiceKey>, title: string, detail?: string) => (
    <View style={styles.row}>
      <View style={styles.fill}>
        <Text style={styles.rowTitle}>{t(title)}</Text>
        {detail ? <Text style={styles.detail}>{t(detail)}</Text> : null}
      </View>
      <Switch accessibilityLabel={t(title)} value={prefs[key]} disabled={saving}
        onValueChange={value => update(key, value)} trackColor={{ false: colors.line, true: colors.pink }}
        {...(Platform.OS === 'web' ? { activeThumbColor: colors.accent } : {})}
        thumbColor={prefs[key] ? colors.accent : dark ? colors.muted : colors.surface} />
    </View>
  );
  const choices = <K extends ChoiceKey>(key: K, items: { value: Prefs[K]; label: string }[]) => (
    <View accessibilityRole="radiogroup">
      {items.map(option => (
        <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={t(option.label)} aria-checked={prefs[key] === option.value}
          disabled={saving} onPress={() => update(key, option.value)} style={styles.row}>
          <Text style={styles.rowTitle}>{t(option.label)}</Text>
          <Text style={{ fontSize: 22, color: prefs[key] === option.value ? colors.accent : colors.muted }}>
            {prefs[key] === option.value ? '◉' : '○'}
          </Text>
        </Pressable>
      ))}
    </View>
  );
  const dirty = Object.keys(draft).length > 0;

  return (
    <View style={styles.page} testID="account-privacy-screen">
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t('Back')} hitSlop={12} style={styles.back}>
          <Icon name="chevL" size={20} color={colors.ink} />
        </Pressable>
        <Text style={styles.title}>{t('Privacy & Permissions')}</Text>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
        {loadFailed ? (
          <View>
            <Text accessibilityRole="alert" style={styles.heading}>{t('Permissions unavailable')}</Text>
            <Pressable accessibilityRole="button" style={styles.row} onPress={() => { setLoadFailed(false); setRevision(value => value + 1); }}>
              <Text style={styles.rowTitle}>{t('Try again')}</Text>
            </Pressable>
          </View>
        ) : !saved ? <ActivityIndicator color={colors.accent} style={styles.loading} /> : <>
          <Text style={styles.heading}>{t('Account discovery')}</Text>
          {toggle('discover_phone', 'Phone number', 'Allow people to find you by phone')}
          {toggle('discover_wantiss_id', 'Wantiss ID', 'Allow searches using your Wantiss ID')}
          {toggle('discover_email', 'Email address', 'Allow people to find you by email')}
          {toggle('discover_qr', 'Personal QR code', 'Allow others to discover you by scanning')}
          {prefs.share_gender !== undefined || prefs.share_birthday !== undefined || prefs.show_profile_on_goodies_reviews !== undefined ? <>
            <View testID="privacy-section-separator" style={styles.separator} />
            <Text style={styles.heading}>{t('Profile details')}</Text>
            {prefs.share_gender !== undefined ? toggle('share_gender', 'Show gender on public profile') : null}
            {prefs.share_birthday !== undefined ? toggle('share_birthday', 'Show birthday month and day') : null}
            {prefs.show_profile_on_goodies_reviews !== undefined ? toggle('show_profile_on_goodies_reviews', 'Link my profile on Goodies reviews', 'People can tap your name on approved store reviews.') : null}
          </> : null}
          <View testID="privacy-section-separator" style={styles.separator} />
          <Text style={styles.heading}>{t('Moments privacy')}</Text>
          {choices('moments_visibility', [
            { value: 'public', label: 'Public: Everyone on Wantiss' },
            { value: 'friends', label: 'Friends only' },
            { value: 'private', label: 'Private: Only me' },
          ])}
          <View testID="privacy-section-separator" style={styles.separator} />
          <View onLayout={event => position('membership', event)}>
            <Text style={styles.heading}>{t('Membership privacy')}</Text>
            {choices('membership_visibility', [
              { value: 'public', label: 'Show membership status' },
              { value: 'private', label: 'Keep membership private' },
            ])}
          </View>
          {prefs.show_wishes_granted !== undefined || prefs.show_received_gift_items !== undefined ? <>
            <View testID="privacy-section-separator" style={styles.separator} />
            <View onLayout={event => position('gifts', event)} testID="gift-privacy-section">
              <Text style={styles.heading}>{t('Gifts')}</Text>
              {prefs.show_wishes_granted !== undefined ? <>
                <Text style={styles.subheading}>{t('Wish counts on your profile')}</Text>
                {toggle('show_wishes_granted', 'Wishes granted', 'Show how many delivered gifts you gave')}
                {toggle('show_wishes_came_true', 'Wishes came true', 'Show how many delivered gifts you received')}
              </> : null}
              {prefs.show_received_gift_items !== undefined ? <>
                <Text style={styles.subheading}>{t('Gift activity visibility')}</Text>
                <Text style={styles.detail}>{t('Enable both switches to let others see individual gifts you share.')}</Text>
                {toggle('show_received_gift_items', 'Make received gifts public')}
                {toggle('show_granted_gift_items', 'Make granted gifts public')}
              </> : null}
            </View>
          </> : null}
          <View testID="privacy-section-separator" style={styles.separator} />
          <View onLayout={event => position('messages', event)} testID="message-privacy-section">
            <Text style={styles.heading}>{t('Messages')}</Text>
            {prefs.allow_group_invites !== undefined ? toggle('allow_group_invites', 'Allow group invites') : null}
            {toggle('show_last_seen', 'Last seen', 'Visible in chats when both people enable Last seen')}
            {toggle('show_read_receipts', 'Read receipts', 'Visible in chats when both people enable Read receipts')}
          </View>
          <Pressable accessibilityRole="button" disabled={saving || !dirty} onPress={() => void save()}
            style={[styles.save, { backgroundColor: colors.accent }, (saving || !dirty) && styles.disabled]}>
            <Text style={[styles.saveText, dark && { color: colors.surface }]}>{t(saving ? 'Saving…' : 'Save permissions')}</Text>
          </Pressable>
        </>}
      </ScrollView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF' },
  header: { minHeight: 58, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF' },
  back: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  title: { fontSize: 19, fontWeight: '600', color: '#111' },
  content: { paddingHorizontal: 20 },
  subheading: { fontSize: 14, fontWeight: '600', color: '#111111', marginTop: 12, marginBottom: 5 },
  separator: { height: 8, marginHorizontal: -20, marginTop: 10, backgroundColor: '#F0EDF0' },
  loading: { marginTop: 40 },
  heading: { fontSize: 16, fontWeight: '600', color: '#1E1B3A', marginTop: 24, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48,
    paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9E7EB', gap: 14 },
  fill: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '500', color: '#1E1B3A' },
  detail: { fontSize: 12, color: '#8D8997', marginTop: 4 },
  save: { paddingVertical: 15, borderRadius: 12, alignItems: 'center', marginTop: 24 },
  saveText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.55 },
});
