import { useState, type RefObject } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACCENT, Avatar, Dots, Header, Pill, Row, s, type Palette } from './profilePrimitives';
import type { Identity } from './profilePreviewModel';
import type { MemberAccount } from './useMemberAccount';

const fields = [
  { key: 'nickname', label: 'Nickname', limit: 60 },
  { key: 'bio', label: 'Self-introduction', limit: 160 },
  { key: 'gender', label: 'Gender', limit: 60 },
  { key: 'signature', label: 'Personal signature', limit: 60 },
  { key: 'birthday', label: 'Birthday', limit: 10 },
] as const;

export function MemberProfileEditor({ c, account, back, menu, edit, photo, openAccount, openQr, retry }: {
  c: Palette; account?: MemberAccount; back: () => void; menu: () => void;
  edit: (field: keyof Identity) => void; photo?: () => void; openAccount?: () => void;
  openQr?: () => void; retry?: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.page, { backgroundColor: c.bg }]}>
      <Header title="Edit profile" center c={c} back={back}><Dots c={c} onPress={menu} /></Header>
      <ScrollView contentContainerStyle={{ paddingBottom: bottom + 16 }}>
        <View style={[styles.photo, { backgroundColor: c.surface }]}>
          {photo ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={photo} style={styles.photoButton}>
              <Avatar c={c} key={account?.avatarUrl ?? 'default'} uri={account?.avatarUrl} size={96} />
              <Text style={{ color: c.accent }}>Change profile photo</Text>
            </Pressable>
          ) : <Avatar c={c} uri={account?.avatarUrl} size={96} />}
        </View>
        {openAccount ? <Row label="Wantiss account" value={account?.wantissNumber ?? undefined} c={c} onPress={openAccount} /> : null}
        {account?.identity ? fields.map(({ key, label }) =>
          <Row key={key} label={label} value={account.identity?.[key] || 'Add'} c={c} onPress={() => edit(key)} />
        ) : (
          <View style={styles.loadState}>
            {retry && !account ? <ActivityIndicator accessibilityLabel="Loading profile" color={c.accent} /> : <>
              <Text style={{ color: c.ink }}>{retry ? 'Your profile couldn’t be loaded.' : 'Sign in to edit your profile.'}</Text>
              {retry ? <Pill label="Retry" c={c} onPress={retry} /> : null}
            </>}
          </View>
        )}
        {openQr ? <Row label="My QR code" c={c} onPress={openQr} /> : null}
      </ScrollView>
    </View>
  );
}

function validBirthday(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime())
    && parsed.toISOString().slice(0, 10) === value
    && value <= new Date().toISOString().slice(0, 10);
}

export function MemberProfileField({ c, dark, field, initialValue, lock, save, back }: {
  c: Palette; dark: boolean; field: keyof Identity; initialValue: string;
  lock: RefObject<boolean>; save: (field: keyof Identity, value: string) => Promise<void>; back: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { label, limit } = fields.find(option => option.key === field)!;
  const [draft, setDraft] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const multiline = field === 'bio';
  const birthday = field === 'birthday';
  const isPrivate = birthday || field === 'gender';

  async function submit() {
    if (lock.current) return;
    const value = draft.trim();
    if (birthday && value && !validBirthday(value)) {
      setError('Enter a valid birthday in YYYY-MM-DD format.');
      return;
    }
    if (Array.from(value).length > limit) {
      setError(`Use ${limit} characters or fewer.`);
      return;
    }

    lock.current = true;
    setSaving(true);
    setError(undefined);
    try {
      await save(field, value);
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

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.page, { backgroundColor: c.bg }]}
    >
      <Header title={label} c={c} back={back} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        contentContainerStyle={[styles.field, { paddingBottom: bottom + 16 }]}
      >
        <TextInput
          autoFocus
          accessibilityLabel={label}
          value={draft}
          editable={!saving}
          multiline={multiline}
          keyboardAppearance={dark ? 'dark' : 'light'}
          autoCapitalize={birthday ? 'none' : 'sentences'}
          autoCorrect={!birthday}
          placeholder={birthday ? 'YYYY-MM-DD' : label}
          placeholderTextColor={c.muted}
          onChangeText={value => { setDraft(value); setError(undefined); }}
          style={[s.input, multiline && styles.multiline, { backgroundColor: c.surface, borderColor: c.line, color: c.ink }]}
        />
        {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: saving, disabled: saving }}
          disabled={saving}
          onPress={() => void submit()}
          style={[s.primary, { backgroundColor: ACCENT, opacity: saving ? 0.65 : 1 }]}
        >
          <Text style={{ color: '#FFF', fontWeight: '600' }}>{saving ? 'Saving…' : 'Save'}</Text>
        </Pressable>
        {isPrivate ? <Text style={{ color: c.muted }}>Only you can see this field.</Text> : null}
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
  multiline: { minHeight: 104, textAlignVertical: 'top' },
});
