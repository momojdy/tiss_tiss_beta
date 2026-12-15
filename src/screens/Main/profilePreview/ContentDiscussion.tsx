import { lazy, Suspense, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { Avatar, Header, palette, type Palette } from './profilePrimitives';
import type { ConnectionPerson } from './connections';
import {
  deleteContentComment, discussionProfile, likeWorkComment, postContentComment, readContentComments, type ContentComment,
  type DiscussionKind,
} from './content-discussion';
import { newProfileWorkId } from './work-image';

const MemberProfile = lazy(() => import('../mainMessagesScreen'));

const maxLength = 600;

export function CommentButton({ onPress, c, label }: { onPress: () => void; c: Palette; label: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.icon, pressed && { backgroundColor: c.raised }]}>
    <MaterialCommunityIcons name="comment-outline" color={c.accent} size={22} />
  </Pressable>;
}

export function ContentDiscussion({ kind, id, c, onOpenPerson }: {
  kind: DiscussionKind; id: string; c: Palette; onOpenPerson: (person: ConnectionPerson) => void;
}) {
  const { t } = useWantissLanguage();
  const [items, setItems] = useState<ContentComment[]>([]);
  const [next, setNext] = useState<Pick<ContentComment, 'created_at' | 'id'>>();
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const generation = useRef(0);
  const pending = useRef(false);
  const mutation = useRef(false);
  const sent = useRef<{ body: string; id: string } | null>(null);

  const load = useCallback(async (cursor?: typeof next) => {
    if (pending.current) return;
    pending.current = true;
    const version = generation.current;
    setLoading(true);
    setLoadFailed(false);
    try {
      const result = await readContentComments(kind, id, cursor);
      if (version !== generation.current) return;
      setItems(old => cursor ? [...old, ...result.items] : result.items);
      setNext(result.next);
    } catch {
      if (version === generation.current) {
        setItems([]);
        setNext(undefined);
        setLoadFailed(true);
      }
    } finally {
      if (version === generation.current) {
        pending.current = false;
        setLoading(false);
      }
    }
  }, [id, kind]);

  useEffect(() => {
    void load();
    return () => {
      generation.current += 1;
      pending.current = false;
    };
  }, [load]);

  async function post() {
    const body = draft.trim();
    if (!body || mutation.current || pending.current) return;
    const version = generation.current;
    const request = sent.current?.body === body ? sent.current : { body, id: newProfileWorkId() };
    sent.current = request;
    mutation.current = true;
    setBusy(true);
    setNotice('');
    try {
      await postContentComment(kind, id, request.id, body);
      if (version !== generation.current) return;
      sent.current = null;
      setDraft('');
      await load();
    } catch {
      if (version === generation.current) setNotice('Could not post your comment.');
    } finally {
      mutation.current = false;
      if (version === generation.current) setBusy(false);
    }
  }

  async function toggleLike(comment: ContentComment) {
    if (mutation.current || pending.current) return;
    const version = generation.current;
    const liked = !comment.liked;
    mutation.current = true;
    setBusy(true);
    setNotice('');
    try {
      await likeWorkComment(id, comment.id, liked);
      if (version === generation.current) setItems(items => items.map(item => item.id === comment.id
        ? { ...item, liked, likes: Math.max(0,(item.likes ?? 0)+(liked ? 1 : -1)) } : item));
    } catch {
      if (version === generation.current) setNotice('Could not update this comment.');
    } finally {
      mutation.current = false;
      if (version === generation.current) setBusy(false);
    }
  }

  function remove(comment: ContentComment) {
    if (mutation.current || pending.current) return;
    Alert.alert(t('Delete this comment?'), undefined, [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Delete'), style: 'destructive', onPress: async () => {
        if (mutation.current || pending.current) return;
        const version = generation.current;
        mutation.current = true;
        setBusy(true);
        setNotice('');
        try {
          await deleteContentComment(kind, id, comment.id);
          if (version === generation.current) {
            setItems(previous => previous.filter(item => item.id !== comment.id));
            await load();
          }
        } catch {
          if (version === generation.current) setNotice('Could not delete this comment.');
        } finally {
          mutation.current = false;
          if (version === generation.current) setBusy(false);
        }
      } },
    ]);
  }

  return <View testID="content-discussion" style={[styles.thread, { borderColor: c.line }]}>
    <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{t('Comments')}</Text>
    {!loading && !loadFailed && !items.length ? <Text style={{ color: c.muted }}>{t('No comments yet')}</Text> : null}
    {items.map(comment => <View key={comment.id} style={[styles.comment, { borderColor: c.line }]}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={comment.name || t('Wantiss member')}
          onPress={() => onOpenPerson(discussionProfile(comment))} style={styles.author}>
          <Avatar c={c} size={30} uri={comment.avatar_url} />
          <Text numberOfLines={1} style={[styles.authorName, { color: c.ink }]}>{comment.name || t('Wantiss member')}</Text>
        </Pressable>
        {kind==='work'&&typeof comment.likes==='number'?<Pressable accessibilityRole="button"
          accessibilityLabel={t(comment.liked?'Unlike comment':'Like comment')}
          accessibilityState={{ selected:!!comment.liked,disabled:busy }} disabled={busy}
          onPress={()=>void toggleLike(comment)} style={styles.icon}>
          <MaterialCommunityIcons name={comment.liked?'heart':'heart-outline'} color={comment.liked?c.accent:c.muted} size={19}/>
          {comment.likes>0?<Text style={{fontSize:10,color:c.muted}}>{comment.likes}</Text>:null}
        </Pressable>:null}
        {comment.can_delete ? <Pressable disabled={busy} accessibilityRole="button"
          accessibilityLabel={t('Delete comment')} onPress={() => remove(comment)} style={styles.icon}>
          <MaterialCommunityIcons name="delete-outline" color={c.muted} size={19} />
        </Pressable> : null}
      </View>
      <Text selectable style={[styles.body, { color: c.ink }]}>{comment.body}</Text>
    </View>)}
    {notice ? <Text accessibilityLiveRegion="polite" style={{ color: c.ink }}>{t(notice)}</Text> : null}
    {loading ? <ActivityIndicator color={c.accent} /> :
      loadFailed ? <View style={styles.row}>
        <Text style={[styles.grow, { color: c.ink }]}>{t('Could not load comments.')}</Text>
        <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.textAction}>
          <Text style={{ color: c.accent }}>{t('Try again')}</Text>
        </Pressable>
      </View> : next ? <Pressable disabled={busy} accessibilityRole="button" onPress={() => void load(next)} style={styles.textAction}>
        <Text style={{ color: c.accent }}>{t('Load more')}</Text>
      </Pressable> : null}
    {!loadFailed ? <View style={styles.row}>
      <TextInput accessibilityLabel={t('Write a comment')} placeholder={t('Write a comment')}
        placeholderTextColor={c.muted} editable={!busy} multiline maxLength={maxLength} value={draft} onChangeText={setDraft}
        style={[styles.textField, { color: c.ink, backgroundColor: c.raised }]} />
      <Pressable accessibilityRole="button" accessibilityLabel={t('Post comment')}
        disabled={!draft.trim() || busy || loading} onPress={() => void post()}
        style={[styles.icon, { opacity: !draft.trim() || busy || loading ? 0.4 : 1 }]}>
        <MaterialCommunityIcons name="send" size={20} color={c.accent} />
      </Pressable>
    </View> : null}
  </View>;
}

export function MemberProfileModal({ person, close }: { person: ConnectionPerson; close: () => void }) {
  const { dark } = useMainAppearance();
  const profileBack = useRef<(() => boolean) | null>(null);
  const register = useCallback((back: () => boolean) => {
    profileBack.current = back;
    return () => { if (profileBack.current === back) profileBack.current = null; };
  }, []);
  return <Modal visible animationType="slide" presentationStyle="fullScreen"
    onRequestClose={() => { if (!profileBack.current?.()) close(); }}>
    <SafeAreaProvider style={{ flex: 1, backgroundColor: palette(dark).bg }}>
      <Suspense fallback={<ActivityIndicator color={palette(dark).accent} />}>
        <MemberProfile connectionProfileId={person.id} connectionProfileSeed={person}
          registerConnectionBack={register} onBack={close} />
      </Suspense>
    </SafeAreaProvider>
  </Modal>;
}

export function DiscussionModal({ kind, id, close, preview }: { kind: DiscussionKind; id: string; close: () => void; preview?: ReactNode }) {
  const { dark } = useMainAppearance();
  const { t } = useWantissLanguage();
  const c = palette(dark);
  const [person, setPerson] = useState<ConnectionPerson>();
  const profileBack = useRef<(() => boolean) | null>(null);
  const register = useCallback((back: () => boolean) => {
    profileBack.current = back;
    return () => { if (profileBack.current === back) profileBack.current = null; };
  }, []);
  const closePerson = () => setPerson(undefined);
  const back = () => {
    if (!person) close();
    else if (!profileBack.current?.()) closePerson();
  };

  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={back}>
    <SafeAreaProvider style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, display: person ? 'none' : 'flex' }}>
        <Header c={c} title={t('Comments')} back={close} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.bodyContainer}>
          {preview}
          <ContentDiscussion key={id} kind={kind} id={id} c={c} onOpenPerson={setPerson} />
        </ScrollView>
      </KeyboardAvoidingView>
      {person ? <Suspense fallback={<ActivityIndicator color={c.accent} />}>
        <MemberProfile connectionProfileId={person.id} connectionProfileSeed={person}
          registerConnectionBack={register} onBack={closePerson} />
      </Suspense> : null}
    </SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  thread: { paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
  heading: { fontSize: 17, fontWeight: '600' },
  bodyContainer: { paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  comment: { paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  author: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  authorName: { flex: 1, fontWeight: '600' },
  body: { paddingLeft: 38, fontSize: 14, lineHeight: 20 },
  icon: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  grow: { flex: 1 },
  textField: { flex: 1, minHeight: 44, maxHeight: 108, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 10 },
  textAction: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
