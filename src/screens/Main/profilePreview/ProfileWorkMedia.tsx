import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { workPhotoLimit, type WorkMedia } from '../../../lib/profileActivityBackend';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { Header, Row, type Palette } from './profilePrimitives';

export function newProfileWorkId() {
  return globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const n = Math.floor(Math.random() * 16);
    return (character === 'x' ? n : (n & 3) | 8).toString(16);
  });
}

export async function readWorkPhoto(uri: string) {
  return Platform.OS === 'web'
    ? (await fetch(uri)).arrayBuffer()
    : new File(uri).arrayBuffer();
}

export function ProfileWorkMedia({ c, back, next }: { c: Palette; back: () => void; next: (media?: WorkMedia) => void }) {
  const { t } = useWantissLanguage();
  const [error, setError] = useState('');
  async function choosePhoto() {
    setError('');
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      const photo = picked.assets?.[0];
      if (picked.canceled || !photo) return;
      const mime = photo.mimeType ?? 'image/jpeg';
      if (photo.fileSize && photo.fileSize > workPhotoLimit) {
        setError('Choose a photo smaller than 6 MB.');
        return;
      }
      if (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') {
        setError('Choose a JPEG, PNG or WebP photo.');
        return;
      }
      next({ uri: photo.uri, contentType: mime, extension: mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg' });
    } catch {
      setError('Unable to choose a photo.');
    }
  }
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header c={c} title={t('Create a work')} back={back} />
    <Row c={c} label={t('Choose a photo')} onPress={() => void choosePhoto()} />
    <Row c={c} label={t('Write without a photo')} onPress={() => next()} />
    {error ? <Text accessibilityRole="alert" style={{ color: c.ink, padding: 14 }}>{t(error)}</Text> : null}
  </View>;
}
