import { useEffect, useState, type ComponentProps } from 'react';
import {
  FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
  type ImageSourcePropType,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WorkActivityKind } from '../../../lib/profileActivityStore';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { Header, type Palette } from './profilePrimitives';

const previewColumns = 6;
export const profileWorksPreviewLimit = previewColumns * 2;

export type GalleryWork = {
  id: string;
  caption: string;
  image?: ImageSourcePropType;
  mediaPath?: string | null;
  signature?: string | null;
  signatureColor?: string | null;
  automaticSignature?: boolean;
  privateWork?: boolean;
};

type Translate = (source: string) => string;
type LoadPhoto = (path: string) => Promise<string | undefined>;
type Activity = {
  selected: (id: string, kind: WorkActivityKind) => boolean;
  toggle: (id: string, kind: WorkActivityKind, selected: boolean) => void;
};

const actions = [
  { kind: 'liked', icon: 'heart-outline', active: 'heart', add: 'Like', remove: 'Unlike publication' },
  { kind: 'collected', icon: 'bookmark-outline', active: 'bookmark', add: 'Collect', remove: 'Remove from collection' },
  { kind: 'reacted', icon: 'emoticon-happy-outline', active: 'emoticon-happy', add: 'React', remove: 'Remove reaction' },
] as const satisfies ReadonlyArray<{
  kind: WorkActivityKind;
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  active: ComponentProps<typeof MaterialCommunityIcons>['name'];
  add: string;
  remove: string;
}>;

type Selection = { kind: 'gallery' } | { kind: 'single'; id: string };

function Artwork({ work, c, thumbnail, source }: {
  work: GalleryWork; c: Palette; thumbnail?: boolean; source?: ImageSourcePropType;
}) {
  const [ratio, setRatio] = useState(4 / 3);
  if (!source && !thumbnail && !work.mediaPath) return null;
  return <View style={[
    styles.artwork, { backgroundColor: c.raised },
    thumbnail ? styles.thumbnailArt : { aspectRatio: ratio },
  ]}>
    {source ? <>
      <Image source={source} style={styles.image} resizeMode={thumbnail ? 'cover' : 'contain'}
        onLoad={thumbnail ? undefined : event => {
          const size = event.nativeEvent.source;
          if (size && size.width > 0 && size.height > 0) setRatio(Math.max(0.62, Math.min(2, size.width / size.height)));
        }} />
      <CreatorSignature path={work.signature} color={work.signatureColor} opacity={workSignatureOpacity} />
    </> : thumbnail && work.caption.trim() ? (
      <Text numberOfLines={3} style={[styles.textThumbnail, { color: c.ink }]}>{work.caption}</Text>
    ) : <MaterialCommunityIcons name={work.mediaPath ? 'image-outline' : 'text-box-outline'} size={20} color={c.muted} />}
  </View>;
}

function WorkCard({ work, c, t, activity, loadPhoto }: {
  work: GalleryWork; c: Palette; t: Translate; activity?: Activity; loadPhoto?: LoadPhoto;
}) {
  const [photo, setPhoto] = useState<string>();
  const path = work.mediaPath;

  useEffect(() => {
    if (!path || work.image || !loadPhoto) return;
    let active = true;
    void loadPhoto(path).then(uri => { if (active) setPhoto(uri); }).catch(() => undefined);
    return () => { active = false; };
  }, [path, work.image, loadPhoto]);

  const source = work.image ?? (photo ? { uri: photo } : undefined);
  return <View style={[styles.work, { backgroundColor: c.surface, borderColor: c.line }]} testID={'gallery-work-' + work.id}>
    <Artwork work={work} source={source} c={c} />
    {work.caption ? <Text style={[styles.caption, { color: c.ink }]}>{work.caption}</Text> : null}
    {!source && !path ? <CreatorSignature path={work.signature}
      color={work.automaticSignature ? c.ink : work.signatureColor ?? c.ink} opacity={workSignatureOpacity} inline /> : null}
    {activity || work.privateWork ? <View style={[styles.footer, { borderTopColor: c.line }]}>
      {work.privateWork ? <Text style={[styles.privacy, { color: c.muted }]}>{t('Private work')}</Text> : null}
      {activity ? <View style={styles.actions}>
        {actions.map(({ kind, icon, active, add, remove }) => {
          const selected = activity.selected(work.id, kind);
          return <Pressable key={kind} accessibilityRole="button" accessibilityLabel={t(selected ? remove : add)}
            accessibilityState={{ selected }} onPress={() => activity.toggle(work.id, kind, !selected)}
            style={({ pressed }) => [styles.action, { backgroundColor: pressed ? c.raised : 'transparent' }]}>
            <MaterialCommunityIcons name={selected ? active : icon} size={23} color={selected ? c.accent : c.ink} />
          </Pressable>;
        })}
      </View> : null}
    </View> : null}
  </View>;
}

function GalleryDialog({ works, focusedWork, c, t, activity, loadPhoto, close }: {
  works: readonly GalleryWork[]; focusedWork?: GalleryWork; c: Palette; t: Translate; activity?: Activity;
  loadPhoto?: LoadPhoto; close: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const renderWork = (work: GalleryWork) => (
    <WorkCard key={work.id + ':' + (work.mediaPath ?? '')} work={work} c={c} t={t} activity={activity} loadPhoto={loadPhoto} />
  );
  const body = [styles.galleryContent, { paddingBottom: Math.max(bottom, 16) + 8 }];
  return <View style={[styles.screen, { backgroundColor: c.bg }]} onAccessibilityEscape={close}>
    <Header title={t(focusedWork ? 'Work' : 'Works')} c={c} back={close} />
    {focusedWork ? (
      <ScrollView contentContainerStyle={body}>{renderWork(focusedWork)}</ScrollView>
    ) : (
      <FlatList data={works} initialNumToRender={3} maxToRenderPerBatch={4} windowSize={5}
        keyExtractor={work => work.id} renderItem={({ item }) => renderWork(item)} contentContainerStyle={body} />
    )}
  </View>;
}

export function ProfileWorksGallery({ works, c, t, activity, loadPhoto }: {
  works: readonly GalleryWork[]; c: Palette; t: Translate; activity?: Activity; loadPhoto?: LoadPhoto;
}) {
  const { width } = useWindowDimensions();
  const size = Math.max(64, Math.min(92, Math.round(width * 0.225)));
  const [selection, setSelection] = useState<Selection>();
  const focusedWork = selection?.kind === 'single' ? works.find(item => item.id === selection.id) : undefined;
  const close = () => setSelection(undefined);
  const columns = works.slice(0, previewColumns).map((work, index) => [work, works[index + previewColumns]]);

  if (!works.length) return null;
  return <View style={styles.section} testID="profile-published-works">
    <View style={styles.header}>
      <Text style={[styles.heading, { color: c.ink }]}>{t('Works')}</Text>
      {works.length > 1 ? (
        <Pressable accessibilityRole="button" onPress={() => setSelection({ kind: 'gallery' })}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
          <Text style={[styles.moreLabel, { color: c.accent }]}>{t('See more')}</Text>
        </Pressable>
      ) : null}
    </View>
    <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip} testID="profile-works-strip">
      {columns.map(([top, bottom]) => <View key={top.id} style={styles.column}>
        {[top, bottom].map(work => work ? (
          <Pressable key={work.id} accessibilityRole="button" accessibilityLabel={work.caption.trim() || t('Open work')}
            onPress={() => setSelection({ kind: 'single', id: work.id })}
            style={({ pressed }) => [{ width: size, height: size }, pressed && styles.pressed]}>
            <Artwork thumbnail work={work} source={work.image} c={c} />
          </Pressable>
        ) : null)}
      </View>)}
    </ScrollView>
    {selection?.kind === 'gallery' || focusedWork ? (
      <Modal animationType="slide" visible onRequestClose={close}>
        <SafeAreaProvider>
          <GalleryDialog works={works} focusedWork={focusedWork} c={c} t={t} close={close}
            activity={activity} loadPhoto={loadPhoto} />
        </SafeAreaProvider>
      </Modal>
    ) : null}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 7, marginTop: 12 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 42 },
  heading: { fontSize: 17, fontWeight: '600' },
  more: { justifyContent: 'center', minHeight: 44, paddingLeft: 12 },
  moreLabel: { fontSize: 13, fontWeight: '600' },
  strip: { gap: 6, paddingBottom: 4 },
  column: { gap: 6 },
  pressed: { opacity: 0.7 },
  artwork: { width: '100%', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbnailArt: { height: '100%', borderRadius: 9 },
  image: { width: '100%', height: '100%' },
  textThumbnail: { paddingHorizontal: 7, fontSize: 11, lineHeight: 15, fontWeight: '500' },
  screen: { flex: 1 },
  galleryContent: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 14, paddingTop: 14, gap: 14 },
  work: { borderRadius: 15, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  caption: { paddingHorizontal: 13, paddingVertical: 12, fontSize: 14, lineHeight: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', minHeight: 45, paddingHorizontal: 6, borderTopWidth: StyleSheet.hairlineWidth },
  privacy: { fontSize: 12, paddingLeft: 7 },
  actions: { marginLeft: 'auto', flexDirection: 'row', gap: 1 },
  action: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
