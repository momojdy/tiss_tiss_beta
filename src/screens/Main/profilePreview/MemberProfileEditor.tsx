import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import { useRef, useState, type RefObject } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACCENT, Avatar, Dots, Glyph, Header, Pill, Row, s, type Palette } from './profilePrimitives';
import type { Identity } from './profilePreviewModel';
import type { MemberAccount, MemberFieldOptions } from './useMemberAccount';
import { SignatureDrawing } from '../../../shared/member/CreatorSignature';
import { GenderBadge } from '../../../shared/member/GenderBadge';
import { compactBioSpacing, formatBirthdayInput, initialGenderChoice, validBirthday, validSignature, type GenderChoice } from '../../../shared/member/memberIdentity';
import { profileEmoticons } from '../../../shared/member/profileEmoticons';
import { BirthdayWheel } from './BirthdayWheel';
import { SignaturePad } from './SignaturePad';
import { useSignatureOrientation } from './useSignatureOrientation';

const genderChoices = [
  { key: 'male', label: 'Male' },
  { key: 'female', label: 'Female' },
  { key: 'other', label: 'Other' },
] as const;

const fields = [
  { key: 'nickname', label: 'Nickname', limit: 60 },
  { key: 'bio', label: 'Self-introduction', limit: 200 },
  { key: 'gender', label: 'Gender', limit: 60 },
  { key: 'signature', label: 'Personal signature', limit: 60 },
  { key: 'birthday', label: 'Birthday', limit: 10 },
] as const;

export function MemberProfileEditor({ c, account, back, menu, edit, photo, openAccount, openAdvancedProfile, retry }: {
  c: Palette; account?: MemberAccount; back: () => void; menu: () => void;
  edit: (field: keyof Identity) => void; photo?: () => void; openAccount?: () => void;
  openAdvancedProfile?: () => void; retry?: () => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.me.memberprofileeditor");

  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.page, { backgroundColor: c.bg }]}>
      <Header title={accountCopy("copy_15c4aa13037e", "Edit profile")} center c={c} back={back}><Dots c={c} onPress={menu} /></Header>
      <ScrollView contentContainerStyle={{ paddingBottom: bottom + 16 }}>
        <View style={[styles.photo, { backgroundColor: c.surface }]}>
          {photo ? (
            <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_ec55182579cd", "Change profile photo")} onPress={photo} style={styles.photoButton}>
              <Avatar c={c} key={account?.avatarUrl ?? 'default'} uri={account?.avatarUrl} size={96} />
              <Text style={{ color: c.accent }}>{accountCopy("copy_ec55182579cd", "Change profile photo")}</Text>
            </Pressable>
          ) : <Avatar c={c} uri={account?.avatarUrl} size={96} />}
        </View>
        {openAccount ? <Row label={accountCopy("copy_7f56a1b0e051", "Wantiss account")} value={account?.wantissNumber ?? undefined} c={c} onPress={openAccount} /> : null}
        {account?.identity ? fields.map(({ key, label }) =>
          key === 'signature' && account.signatureInk && validSignature(account.signatureInk) ? (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={label}
              onPress={() => edit(key)} style={[s.row, styles.signatureRow, { backgroundColor: c.surface, borderBottomColor: c.line }]}>
              <Text style={{ fontSize: 14, color: c.ink, flex: 1 }}>{label}</Text>
              <View pointerEvents="none" testID="profile-signature-preview" style={styles.signaturePreview}>
                <SignatureDrawing color={c.ink} path={account.signatureInk} strokeWidth={14} fitPreview />
              </View>
              <Glyph name="next" size={15} color={c.muted} />
            </Pressable>
          ) : (
            <Row key={key} label={label} value={key === 'signature' ? 'Draw a signature' : (account.identity?.[key] || 'Add')} c={c} onPress={() => edit(key)} />
          )
        ) : (
          <View style={styles.loadState}>
            {retry && !account ? <ActivityIndicator accessibilityLabel={accountCopy("copy_3535ababfaeb", "Loading profile")} color={c.accent} /> : <>
              <Text style={{ color: c.ink }}>{retry ? accountCopy("copy_b711bca039e3", "Your profile couldn’t be loaded.") : accountCopy("copy_d7d31753a3ca", "Sign in to edit your profile.")}</Text>
              {retry ? <Pill label={accountCopy("copy_942087cc2d41", "Retry")} c={c} onPress={retry} /> : null}
            </>}
          </View>
        )}
        {openAdvancedProfile ? <Row label={accountCopy("copy_5b496d73d394", "Advanced profile")} c={c} onPress={openAdvancedProfile} /> : null}
      </ScrollView>
    </View>
  );
}

export function MemberProfileField({ c, dark, field, account, lock, save, back }: {
  c: Palette; dark: boolean; field: keyof Identity; account: MemberAccount;
  lock: RefObject<boolean>; save: (field: keyof Identity, value: string, options?: MemberFieldOptions) => Promise<void>; back: () => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.me.memberprofileeditor");

  const { bottom, left, right } = useSafeAreaInsets();
  const { label, limit } = fields.find(option => option.key === field)!;
  const storedValue = account.identity?.[field] ?? '';
  const initial = field === 'bio' ? compactBioSpacing(storedValue).trim() : storedValue;
  const [draft, setDraft] = useState(field === 'signature' ? account.signatureInk ?? '' : field === 'gender' && initialGenderChoice(initial, account.genderChoice) !== 'other' ? '' : initial);
  const [choice, setChoice] = useState(() => initialGenderChoice(initial, account.genderChoice));
  const [showGender, setShowGender] = useState(account.genderPublic);
  const [showBirthday, setShowBirthday] = useState(account.birthdayPublic);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const selection = useRef({ start: initial.length, end: initial.length });
  const multiline = field === 'bio';
  const birthday = field === 'birthday';
  const gender = field === 'gender';
  const signature = field === 'signature';
  useSignatureOrientation(signature);
  const genderLabel = choice === 'male' ? 'Male' : choice === 'female' ? 'Female' : choice === 'other' ? draft.trim() : '';

  function change(value: string) {
    const next = multiline ? compactBioSpacing(value) : value;
    const count = multiline ? Array.from(next).length : 0;
    if (count > limit && count >= Array.from(draft).length) return;
    setDraft(next);
    setError(undefined);
  }

  function insertEmoji(emoji: string) {
    const { start, end } = selection.current;
    const before = draft.slice(0, start);
    const next = compactBioSpacing(before + emoji + draft.slice(end));
    if (Array.from(next).length > limit) return;
    const caret = before.length + emoji.length;
    selection.current = { start: caret, end: caret };
    change(next);
  }

  async function submit() {
    if (lock.current) return;
    const value = gender ? genderLabel : draft.trim();
    if (gender && choice === 'other' && !value) {
      setError('Describe your gender or clear the selection.');
      return;
    }
    if (signature && value && !validSignature(value)) {
      setError('The drawing could not be saved. Clear it and try again.');
      return;
    }
    if (birthday && value && !validBirthday(value)) {
      setError('Enter a valid birthday in YYYY-MM-DD format.');
      return;
    }
    if (!signature && Array.from(value).length > limit) {
      setError(`Use ${limit} characters or fewer.`);
      return;
    }

    lock.current = true;
    setSaving(true);
    setError(undefined);
    try {
      await save(field, value, gender ? { choice, public: !!value && showGender } : birthday ? { public: !!value && showBirthday } : undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your change could not be saved. Please try again.');
      return;
    } finally {
      lock.current = false;
      setSaving(false);
    }
    Keyboard.dismiss();
    back();
  }

  const saveButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: saving, disabled: saving }}
      disabled={saving}
      onPress={() => void submit()}
      style={[s.primary, { backgroundColor: ACCENT, opacity: saving ? 0.65 : 1 }]}
    >
      <Text style={{ color: '#FFF', fontWeight: '600' }}>{saving ? accountCopy("copy_23e39291d613", "Saving…") : accountCopy("copy_1509f561f241", "Save")}</Text>
    </Pressable>
  );

  if (signature) {
    return <View style={[styles.page, { backgroundColor: c.bg, paddingLeft: left, paddingRight: right }]}>
      <Header title={label} c={c} back={back} />
      <View style={[styles.drawing, { paddingBottom: bottom + 10 }]} testID="member-signature-workspace">
        <SignaturePad c={c} value={draft} change={change} disabled={saving} />
        {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{error}</Text> : null}
        <View style={styles.signatureActions}>
          {!!draft && !saving ? <>
            <Pill c={c} label={accountCopy("copy_dc8d513c2b0e", "Undo stroke")} onPress={() => change(draft.slice(0, Math.max(0, draft.lastIndexOf(' M'))))} />
            <Pill c={c} label={accountCopy("copy_b802d7be1575", "Clear drawing")} onPress={() => change('')} />
          </> : null}
          <View style={styles.signatureSave}>{saveButton}</View>
        </View>
      </View>
    </View>;
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.page, { backgroundColor: c.bg }]}
    >
      <Header title={label} c={c} back={back} />
      <ScrollView
        nestedScrollEnabled={birthday}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        contentContainerStyle={[styles.field, { paddingBottom: bottom + 16 }]}
      >
        {gender ? <>
          <View accessibilityRole="radiogroup" style={styles.choices}>
            {genderChoices.map(option => <Pressable key={option.key}
              accessibilityRole="radio" aria-checked={choice === option.key} disabled={saving}
              onPress={() => { setChoice(option.key); setError(undefined); }}
              style={[s.pill, { backgroundColor: choice === option.key ? c.pink : c.surface, paddingVertical: 12 }]}
            ><Text style={{ color: c.ink }}>{option.label}</Text></Pressable>)}
          </View>
          {choice === 'other' ? <TextInput accessibilityLabel={accountCopy("copy_2e010ee6853f", "Describe your gender")} placeholder={accountCopy("copy_8a4476a300a8", "e.g. Trans man or non-binary")}
            placeholderTextColor={c.muted} value={draft} editable={!saving} keyboardAppearance={dark ? 'dark' : 'light'}
            onChangeText={change} style={[s.input, { color: c.ink, borderColor: c.line, backgroundColor: c.surface }]} /> : null}
          <GenderBadge label={genderLabel} choice={choice} color={c.accent} showLabel />
          <View style={styles.setting}>
            <Text style={{ color: c.ink, flex: 1 }}>{accountCopy("copy_b8e295255965", "Show on public profile")}</Text>
            <Switch accessibilityLabel={accountCopy("copy_dd1bb309c921", "Show gender on public profile")} value={showGender && !!genderLabel} onValueChange={setShowGender}
              disabled={saving || !genderLabel} trackColor={{ true: ACCENT, false: c.line }} />
          </View>
          {!!choice && !saving ? <Pill c={c} label={accountCopy("copy_d6f3718a241d", "Clear gender")} onPress={() => { setChoice(null); setShowGender(false); change(''); }} /> : null}
        </> : <>
          <View>
            <TextInput
              autoFocus={!birthday}
              accessibilityLabel={label}
              value={draft}
              editable={!saving}
              multiline={multiline}
              keyboardAppearance={dark ? 'dark' : 'light'}
              keyboardType={birthday ? 'number-pad' : 'default'}
              autoCapitalize={birthday ? 'none' : 'sentences'}
              autoCorrect={!birthday}
              placeholder={birthday ? accountCopy("copy_6c48580bf8e9", "YYYY-MM-DD") : label}
              placeholderTextColor={c.muted}
              onSelectionChange={multiline ? event => { selection.current = event.nativeEvent.selection; } : undefined}
              onChangeText={value => change(birthday ? formatBirthdayInput(value, draft) : value)}
              style={[s.input, multiline && styles.multiline, { backgroundColor: c.surface, borderColor: c.line, color: c.ink }]}
            />
            {multiline ? <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_109c2fd4f8a4", "Choose emoji")}
              accessibilityState={{ expanded: emojiOpen }} disabled={saving}
              onPress={() => { Keyboard.dismiss(); setEmojiOpen(open => !open); }}
              style={[styles.emojiAction, styles.bioEmoji, { backgroundColor: c.surface }]}>
              <MaterialCommunityIcons name={emojiOpen ? 'emoticon-happy' : 'emoticon-happy-outline'} size={24} color={c.accent} />
            </Pressable> : null}
          </View>
          {multiline ? <>
            <Text style={[styles.bioCount, { color: c.muted }]}>{Array.from(draft).length} / {limit}</Text>
            {emojiOpen ? <View style={styles.emojiGrid}>
              {profileEmoticons.map(({ value, label }) => {
                const { start, end } = selection.current;
                const atLimit = Array.from(compactBioSpacing(draft.slice(0, start) + value + draft.slice(end))).length > limit;
                return <Pressable key={value} accessibilityRole="button" accessibilityLabel={label}
                  disabled={saving || atLimit} onPress={() => insertEmoji(value)}
                  style={[styles.emojiAction, { backgroundColor: c.surface, opacity: atLimit ? 0.45 : 1 }]}>
                  <Text style={{ fontSize: 22, color: c.ink }}>{value}</Text>
                </Pressable>;
              })}
            </View> : null}
          </> : null}
          {birthday ? <>
            <BirthdayWheel c={c} dark={dark} value={draft} disabled={saving} onChange={value => { Keyboard.dismiss(); change(value); }} />
            <View style={styles.setting}>
              <Text style={{ color: c.ink, flex: 1 }}>{accountCopy("copy_8044a0a815d7", "Show birthday month and day")}</Text>
              <Switch accessibilityLabel={accountCopy("copy_8044a0a815d7", "Show birthday month and day")} value={showBirthday && validBirthday(draft)}
                onValueChange={setShowBirthday} disabled={saving || !validBirthday(draft)} trackColor={{ true: ACCENT, false: c.line }} />
            </View>
            <Text style={{ color: c.muted }}>{accountCopy("copy_6d03744030c3", "Your birth year stays private.")}</Text>
          </> : null}
        </>}
        {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{error}</Text> : null}
        {saveButton}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  photo: { alignItems: 'center', paddingVertical: 22 },
  photoButton: { alignItems: 'center', gap: 10 },
  loadState: { alignItems: 'center', gap: 8, padding: 12 },
  field: { padding: 14, gap: 12 },
  signatureRow: { gap: 3 },
  signaturePreview: { width: 112, height: 46, flexShrink: 1 },
  drawing: { flex: 1, paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  signatureActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  signatureSave: { minWidth: 88 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bioCount: { alignSelf: 'flex-end' },
  bioEmoji: { position: 'absolute', right: 4, bottom: 4 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  emojiAction: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  multiline: { minHeight: 122, paddingBottom: 50, textAlignVertical: 'top' },
});
