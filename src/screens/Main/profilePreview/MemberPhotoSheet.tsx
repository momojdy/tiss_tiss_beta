import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import { useState, type RefObject } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { changeProfilePhoto } from '../../../lib/profilePhoto';
import { Ionicons } from '@expo/vector-icons';
import { s, type Palette } from './profilePrimitives';

type Props = {
  c: Palette;
  userId: string;
  avatarUrl: string | null;
  lock: RefObject<boolean>;
  onSaved: (avatarUrl: string | null) => void;
  onRefresh: () => void;
  onClose: () => void;
};

export function MemberPhotoSheet({ c, userId, avatarUrl, lock, onSaved, onRefresh, onClose }: Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.me.memberphotosheet");

  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (!lock.current) onClose();
  };

  async function save(upload: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      let photo: ImagePicker.ImagePickerAsset | null = null;
      if (upload) {
        const selection = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 1,
        });
        if (selection.canceled || !selection.assets[0]) return;
        photo = selection.assets[0];
      }

      const result = await changeProfilePhoto(userId, avatarUrl, photo);
      onSaved(result.avatarUrl);
      onClose();
      if (result.cleanupPending) {
        Alert.alert('Profile photo updated', 'The old file could not be deleted from storage.');
      }
    } catch (cause) {
      onRefresh();
      setError(cause instanceof Error ? cause.message : 'Try again to change your profile photo.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={s.overlay} accessibilityViewIsModal>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accountCopy("copy_5155f16d8ccc", "Dismiss profile photo options")}
        style={StyleSheet.absoluteFill}
        disabled={busy}
        onPress={close}
      />
      <View testID="member-photo-sheet" style={[s.sheet, { backgroundColor: c.surface, paddingBottom: Platform.OS === 'web' ? 12 : insets.bottom + 12 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{accountCopy("copy_ac8a73189fe3", "Profile photo")}</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void save(true)} style={styles.option}>
          <Ionicons name="image-outline" size={21} color={c.ink} />
          <Text style={[styles.label, { color: c.ink }]}>{accountCopy("copy_f19f0d33e5c0", "Upload from phone")}</Text>
        </Pressable>
        {!!avatarUrl && (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void save(false)} style={styles.option}>
            <Ionicons name="trash-outline" size={21} color={c.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: c.accent }]}>{accountCopy("copy_f46512ab2099", "Remove photo")}</Text>
              <Text style={[styles.caption, { color: c.muted }]}>{accountCopy("copy_5c7a99b3308c", "Use the default Wantiss avatar")}</Text>
            </View>
          </Pressable>
        )}
        {busy && <Text accessibilityLiveRegion="polite" style={[styles.caption, { color: c.muted }]}>{accountCopy("copy_2d88e02a4e8f", "Updating photo…")}</Text>}
        {!!error && <Text accessibilityRole="alert" style={[styles.caption, { color: c.accent }]}>{error}</Text>}
        <Pressable accessibilityRole="button" disabled={busy} onPress={close} style={[styles.cancel, { backgroundColor: c.raised }]}>
          <Text style={[styles.label, { color: c.ink }]}>{accountCopy("copy_19766ed6ccb2", "Cancel")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '600', paddingHorizontal: 8, paddingBottom: 2 },
  option: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 8 },
  label: { fontSize: 15, fontWeight: '500' },
  caption: { fontSize: 12, marginTop: 3, paddingBottom: 2 },
  cancel: { minHeight: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
});
