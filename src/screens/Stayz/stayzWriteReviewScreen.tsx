import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { useNavigation } from '@react-navigation/native';
import { StayzButton } from './stayzButton';
import { StayzScreen } from './stayzScreen';
import { StayzErrorView, StayzSkeleton } from './stayzStates';
import { StayzStars } from './stayzStars';
import { StayzTextField } from './stayzTextField';
import { StayzTxt } from './stayzTxt';
import { useStayzAsync } from './stayzUseAsync';
import { RootProps } from './stayzNavigationTypes';
import { useStayzApi } from './stayzApiContext';
import { useStayzTheme } from './stayzThemeContext';
import { canReview } from './stayzBooking';
import { StayzPhotoSlot } from './stayzPhotoSlot';

export const StayzWriteReviewScreen = ({ route }: RootProps<'WriteReview'>) => {
  const nav = useNavigation();
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const { data: b, loading, error, reload } = useStayzAsync(() => api.getBooking(route.params.id), [api, route.params.id]);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [photos, setPhotos] = useState<{ uri: string; base64: string; path?: string }[]>([]);
  const [picking, setPicking] = useState(false);

  if (loading) return <StayzScreen title="Write a review" titleKey="stayz.WriteReview.title.136286bc5a89"><StayzSkeleton height={160} radius={18} /></StayzScreen>;
  if (error || !b) return <StayzScreen title="Write a review" titleKey="stayz.WriteReview.title.136286bc5a89"><StayzErrorView message={error ?? undefined} onRetry={reload} /></StayzScreen>;

  const pickPhotos = async () => {
    if (picking || busy || photos.length >= 5) return;
    setPicking(true);
    setFailed('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5 - photos.length, quality: 1 });
      if (!result.canceled) {
        const selected: {uri:string;base64:string}[] = [];
        for (const asset of result.assets.slice(0, 5 - photos.length)) {
          const resize = asset.width >= asset.height ? { width: Math.min(asset.width, 1600) } : { height: Math.min(asset.height, 1600) };
          const image = await ImageManipulator.manipulateAsync(asset.uri, [{ resize }], { format: ImageManipulator.SaveFormat.JPEG, compress: 0.8, base64: true });
          if (!image.base64 || image.base64.length * 0.75 > 5 * 1024 * 1024) throw new Error('Choose photos under 5 MB.');
          selected.push({ uri: image.uri, base64: image.base64 });
        }
        setPhotos(previous => [...previous, ...selected].slice(0, 5));
      }
    } catch {
      setFailed('Could not add photos. Choose images under 5 MB.');
    } finally {
      setPicking(false);
    }
  };

  const submit = async () => {
    if (busy || picking || !canReview(b) || rating < 1 || rating > 5) return;
    setBusy(true);
    setFailed('');
    try {
      const paths: string[] = [];
      for (const photo of photos) {
        const path = photo.path ?? await api.uploadReviewPhoto(b.id, photo.base64);
        paths.push(path);
        // Keep successful uploads on retry so a failed later upload is not repeated.
        setPhotos(previous => previous.map(p => p.uri === photo.uri ? { ...p, path } : p));
      }
      await api.submitReview(b.id, rating, text.trim(), paths);
      nav.goBack();
    } catch {
      setFailed('Your review could not be sent. Please try again.');
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <StayzScreen title="Write a review" footer={<StayzButton title="Submit review" onPress={submit} loading={busy} disabled={rating === 0 || picking || !canReview(b)} cmsKey="stayz.WriteReview.title.cb81e6b1cd1a" />} titleKey="stayz.WriteReview.title.136286bc5a89">
      <StayzTxt v="h2">{b.title}</StayzTxt>
      <View style={{ gap: 8 }}>
        <StayzTxt sub cmsKey="stayz.WriteReview.text.1249b7d0bb28">How was your stay?</StayzTxt>
        <StayzStars value={rating} size={36} onChange={setRating} />
      </View>
      <StayzTextField label="Your review (optional)" value={text} onChangeText={setText} multiline maxLength={1000} placeholder="Tell other guests what you liked" placeholderKey="stayz.WriteReview.placeholder.52f1745aee0e" labelKey="stayz.WriteReview.label.f8dedb62392d" />
      <StayzTxt v="h3">Photos · {photos.length}/5</StayzTxt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {photos.map((photo, index) => <Pressable key={`${photo.uri}-${index}`} accessibilityRole="button" accessibilityLabel={`Remove photo ${index + 1}`} disabled={busy || picking} onPress={() => setPhotos(previous => previous.filter((_, i) => i !== index))}>
          <StayzPhotoSlot uri={photo.uri} style={{ width: 90, height: 90, borderRadius: 12 }} />
          <StayzTxt v="caption" center cmsKey="stayz.WriteReview.text.c3812fc4acb8">Remove</StayzTxt>
        </Pressable>)}
      </View>
      <StayzButton title="Add photos" kind="secondary" onPress={pickPhotos} loading={picking} disabled={busy || photos.length >= 5 || !canReview(b)} cmsKey="stayz.WriteReview.title.7b0a3d74494a" />
      {!canReview(b) ? b.reviewed ? <StayzTxt sub cmsKey="stayz.WriteReview.text.8e5db58e85b3">Review submitted.</StayzTxt> : <StayzTxt sub cmsKey="stayz.WriteReview.text.f819423d7cd6">Only completed, unreviewed stays can be reviewed.</StayzTxt> : null}
      {failed ? <StayzTxt color={colors.danger}>{failed}</StayzTxt> : null}
    </StayzScreen>
  );
};
