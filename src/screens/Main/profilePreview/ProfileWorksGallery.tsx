import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
  type ImageSourcePropType, type ViewToken,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReturnToTopButton } from '../../../shared/ui/ReturnToTopButton';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { Header, type Palette } from './profilePrimitives';
import { WorkActions, type WorkActivityActions } from './WorkActions';
import { CommentButton, DiscussionModal } from './ContentDiscussion';
import { recordWorkView, useWorkView, workViewDuration } from './work-views';

const previewColumns = 6;
const viewabilityConfig = { minimumViewTime: workViewDuration, viewAreaCoveragePercentThreshold: 60 };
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
type Selection = { kind: 'gallery' } | { kind: 'single'; id: string; fromGallery?: boolean };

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

function useWorkPhoto(work: GalleryWork, loadPhoto?: LoadPhoto) {
  const [photo, setPhoto] = useState<{ path: string; uri: string }>();
  const path = work.mediaPath;
  useEffect(() => {
    if (!path || work.image || !loadPhoto) return;
    let active = true;
    void loadPhoto(path).then(uri => { if (active && uri) setPhoto({ path, uri }); }).catch(() => undefined);
    return () => { active = false; };
  }, [path, work.image, loadPhoto]);
  return work.image ?? (photo && photo.path === path ? { uri: photo.uri } : undefined);
}

function GalleryTile({ work, c, t, size, loadPhoto, open }: {
  work: GalleryWork; c: Palette; t: Translate; size: number; loadPhoto?: LoadPhoto; open: () => void;
}) {
  const source = useWorkPhoto(work, loadPhoto);
  return <Pressable accessibilityRole="button" accessibilityLabel={work.caption.trim() || t('Open work')}
    onPress={open} style={({ pressed }) => [{ width: size, height: size }, pressed && styles.pressed]}>
    <Artwork thumbnail work={work} source={source} c={c} />
  </Pressable>;
}

function WorkCard({ work, c, t, activity, loadPhoto, openComments }: {
  work: GalleryWork; c: Palette; t: Translate; activity?: WorkActivityActions; loadPhoto?: LoadPhoto;
  openComments?: () => void;
}) {
  const source = useWorkPhoto(work, loadPhoto);
  const path = work.mediaPath;
  return <View style={[styles.work, { backgroundColor: c.surface, borderColor: c.line }]} testID={'gallery-work-' + work.id}>
    <Artwork work={work} source={source} c={c} />
    {work.caption ? <Text style={[styles.caption, { color: c.ink }]}>{work.caption}</Text> : null}
    {!source && !path ? <CreatorSignature path={work.signature}
      color={work.automaticSignature ? c.ink : work.signatureColor ?? c.ink} opacity={workSignatureOpacity} inline /> : null}
    {activity || work.privateWork || openComments ? <View style={[styles.footer, { borderTopColor: c.line }]}>
      {work.privateWork ? <Text style={[styles.privacy, { color: c.muted }]}>{t('Private work')}</Text> : null}
      <View style={styles.actions}>
        {activity ? <WorkActions id={work.id} c={c} t={t} activity={activity} /> : null}
        {openComments ? <CommentButton c={c} label={t('Comments')} onPress={openComments} /> : null}
      </View>
    </View> : null}
  </View>;
}

function GalleryDialog({ works, focusedWork, c, t, activity, loadPhoto, commentsEnabled, trackViews, title, open, close }: {
  works: readonly GalleryWork[]; focusedWork?: GalleryWork; c: Palette; t: Translate; activity?: WorkActivityActions;
  loadPhoto?: LoadPhoto; commentsEnabled?: boolean; trackViews?: boolean;
  title: string; open: (id: string) => void; close: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [discussion, setDiscussion] = useState<GalleryWork>();
  const list = useRef<FlatList<GalleryWork>>(null);
  const [showTop, setShowTop] = useState(false);
  useWorkView(trackViews ? discussion?.id : undefined);
  const onViewableItemsChanged = useCallback(({ changed }: { changed: ViewToken<GalleryWork>[] }) => {
    if (!trackViews) return;
    for (const item of changed) {
      if (item.isViewable) void recordWorkView(item.item.id).catch(() => undefined);
    }
  }, [trackViews]);
  useEffect(() => setShowTop(false), [focusedWork?.id]);
  const body = [styles.galleryContent, { paddingBottom: Math.max(bottom, 16) + 8 }];
  const tiles = [styles.gridContent, { paddingBottom: Math.max(bottom, 16) + 8 }];
  const tileSize = Math.floor((width - 36) / 3);
  return <View style={[styles.screen, { backgroundColor: c.bg }]} onAccessibilityEscape={close}>
    <Header title={title} c={c} back={close} />
    {focusedWork ? (
      <FlatList ref={list} key={focusedWork.id} scrollEventThrottle={16}
        viewabilityConfig={viewabilityConfig} onViewableItemsChanged={onViewableItemsChanged}
        onScroll={({nativeEvent})=>setShowTop(nativeEvent.contentOffset.y>560)} data={[focusedWork, ...works.filter(work => work.id !== focusedWork.id)]}
        initialNumToRender={2} maxToRenderPerBatch={4} windowSize={5} keyExtractor={work => work.id}
        renderItem={({ item }) => <WorkCard work={item} c={c} t={t} activity={activity} loadPhoto={loadPhoto}
          openComments={commentsEnabled ? () => setDiscussion(item) : undefined} />}
        contentContainerStyle={body} testID="profile-work-feed" />
    ) : (
      <FlatList ref={list} key="grid" scrollEventThrottle={16}
        onScroll={({nativeEvent})=>setShowTop(nativeEvent.contentOffset.y>560)} data={works} numColumns={3} keyExtractor={work => work.id}
        initialNumToRender={6} maxToRenderPerBatch={9} columnWrapperStyle={styles.gridRow}
        renderItem={({ item }) => <GalleryTile work={item} size={tileSize} c={c} t={t} loadPhoto={loadPhoto} open={() => open(item.id)} />}
        contentContainerStyle={tiles} testID="profile-works-grid" />
    )}
    {showTop?<ReturnToTopButton testID="profile-works-top" bottom={Math.max(bottom,16)+8}
      onPress={()=>list.current?.scrollToOffset({offset:0,animated:true})}/>:null}
    {discussion ? <DiscussionModal kind="work" id={discussion.id} close={() => setDiscussion(undefined)}
      preview={<WorkCard work={discussion} c={c} t={t} loadPhoto={loadPhoto} />} /> : null}
  </View>;
}

export function ProfileWorksGallery({ works, c, t, activity, loadPhoto, commentsEnabled, trackViews, title }: {
  works: readonly GalleryWork[]; c: Palette; t: Translate; activity?: WorkActivityActions; loadPhoto?: LoadPhoto;
  commentsEnabled?: boolean; trackViews?: boolean; title?: string;
}) {
  const { width } = useWindowDimensions();
  const size = Math.max(64, Math.min(92, Math.round(width * 0.225)));
  const [selection, setSelection] = useState<Selection>();
  const focusedWork = selection?.kind === 'single' ? works.find(item => item.id === selection.id) : undefined;
  const close = () => setSelection(selection?.kind === 'single' && selection.fromGallery ? { kind: 'gallery' } : undefined);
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
            activity={activity} loadPhoto={loadPhoto} commentsEnabled={commentsEnabled} trackViews={trackViews}
            title={title ?? t('Works')} open={id => setSelection({ kind: 'single', id, fromGallery: true })} />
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
  actions: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-end' },
  gridContent: { padding: 12, gap: 6 },
  gridRow: { gap: 6 },
  footer: { minHeight: 45, paddingHorizontal: 6, borderTopWidth: StyleSheet.hairlineWidth },
  privacy: { fontSize: 12, paddingLeft: 7 },
});
