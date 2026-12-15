import { useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme, type ImageSourcePropType } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { WishRecognitionIcons } from '../home/discovery/PreviewWishlistScreen';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { SocialPage } from './ProfilePages';
import { ProfileWorksGallery } from './ProfileWorksGallery';
import type { WorkReaction } from '../../../shared/member/work-reactions';
import { PrivacyPage } from './ProfileTools';
import { chooseProfileWorkPhoto, WorkComposer, type WorkComposerInput, type WorkComposition } from './WorkComposer';
import { newProfileWorkId } from './work-image';
import { ProfileWorkMedia } from './ProfileWorkMedia';
import { DeleteWorksSheet, ShareProfileSheet } from './CreatorWorkSheets';
import { MemberProfileField } from './MemberProfileEditor';
import { Header, Pill, Row, palette, photos, profilePostImage, s, type Palette } from './profilePrimitives';
import { filterPosts, type Post, type Privacy, type Route, type Tab } from './profilePreviewModel';
import { sampleGifts, sampleMember, sampleMoments, samplePosts, samplePrivacy, sampleWishes } from './profileComparisonFixtures';

type Moment = (typeof sampleMoments)[number];
type GiftDirection = keyof typeof sampleGifts;
type VisitorPane = 'connections' | 'profile' | 'moments' | 'wishlist' | 'message' | GiftDirection;
const english = (source: string) => source;

export default function ProfileComparisonPreview() {
  return <SafeAreaProvider><Comparison /></SafeAreaProvider>;
}

function Comparison() {
  const initialDark = useColorScheme() === 'dark';
  const [dark, setDark] = useState(initialDark);
  const [view, setView] = useState<'owner' | 'visitor'>('owner');
  const [ownerPage, setOwnerPage] = useState<Route>();
  const [visitorPage, setVisitorPage] = useState<VisitorPane>('profile');
  const [identity, setIdentity] = useState(sampleMember.identity);
  const [privacy, setPrivacy] = useState<Privacy>(samplePrivacy);
  const [posts, setPosts] = useState(samplePosts);
  const [tab, setTab] = useState<Tab>('Works');
  const [compose, setCompose] = useState<{ input: WorkComposerInput; draftId?: string }>();
  const [drafts, setDrafts] = useState<{ id: string; input: WorkComposerInput }[]>([]);
  const [pickerError, setPickerError] = useState('');
  const picker = useRef(0);
  const [privateOnly, setPrivateOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [batch, setBatch] = useState(false);
  const [following, setFollowing] = useState(true);
  const [visitorWorkSelections, setVisitorWorkSelections] = useState<Record<string, boolean>>({});
  const [visitorReactions, setVisitorReactions] = useState<Partial<Record<string, WorkReaction>>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const editLock = useRef(false);
  const c = palette(dark);
  const insets = useSafeAreaInsets();

  const visibleMoments = privacy.moments === 'Private' ? [] : sampleMoments.filter(moment => !moment.private);
  const visibleWorks = privacy.works === 'Only me' || (privacy.works === 'Followers' && !following)
    ? [] : filterPosts(posts, 'Works').filter(post => !post.private);
  const followers = sampleMember.followers - Number(!following);
  const closeOwnerPage = () => {
    picker.current++;
    setCompose(undefined);
    setOwnerPage(undefined);
  };
  const openCompose = (input: WorkComposerInput, draftId?: string) => {
    picker.current++;
    setCompose({ input, draftId });
    setOwnerPage({ id: 'compose', page: 'compose' });
  };
  const pickPhoto = () => {
    setPickerError('');
    const request = ++picker.current;
    void chooseProfileWorkPhoto().then(uri => {
      if (uri && picker.current === request) openCompose({ uri, startWith: 'photo' });
    }).catch(() => {
      if (picker.current === request) setPickerError('Unable to choose a photo.');
    });
  };
  const createWork = () => {
    setPickerError('');
    setOwnerPage({ id: 'media', page: 'media' });
  };
  async function saveSample(value: WorkComposition, publish: boolean) {
    const draftId=compose?.draftId;
    const uri=value.photo?.uri??(compose?.input.hasPhoto?compose.input.uri:undefined);
    if (!publish) {
      if (!draftId&&drafts.length>=5) throw new Error('Delete a draft to save another Work.');
      const item={id:draftId??newProfileWorkId(),input:{
        uri,hasPhoto:!!uri,caption:value.caption,privateWork:value.privateWork,signed:value.signed,
        ink:value.ink,choice:value.choice,rememberPrivacy:value.rememberPrivacy,
      }};
      setDrafts(previous=>[item,...previous.filter(draft=>draft.id!==item.id)]);
      setCompose(undefined);
      setOwnerPage({id:'preview-drafts',page:'utility'});
      return;
    }
    const post: Post = {
      id:'work-preview-'+(draftId??newProfileWorkId()), image:uri?{uri}:undefined,
      title:value.caption,private:value.privateWork,signature:value.signed?samplePosts[0].signature:undefined,
      signatureColor:value.ink??undefined,signatureChoice:value.choice,liked:false,saved:false,reacted:false,
    };
    setPosts(previous=>[post,...previous]);
    if(draftId)setDrafts(previous=>previous.filter(draft=>draft.id!==draftId));
    setTab('Works');
    setPrivateOnly(false);
    closeOwnerPage();
  }
  const openVisitor = () => {
    setVisitorPage('profile');
    setView('visitor');
  };
  const openOwner = () => {
    closeOwnerPage();
    setView('owner');
  };
  const open = (id: string, title: string) => setOwnerPage({ id, title, page: 'utility' });

  function renderOwner() {
    if (!ownerPage) return <SocialPage
      c={c} dark={dark} identity={identity} privacy={privacy} posts={posts} tab={tab} setTab={setTab}
      privateOnly={privateOnly} setPrivateOnly={setPrivateOnly} selected={selected} setSelected={setSelected}
      batch={batch} setBatch={setBatch} go={setOwnerPage} back={openVisitor} manage={() => open('manage', 'Manage works')}
      share={() => setShowShare(true)} create={createWork}
      demo={{
        avatar: sampleMember.avatar,
        stats: followers + ' followers · ' + sampleMember.following + ' following · ' + sampleMember.likes + ' likes',
        recognition: sampleMember.recognition,
        beforeTabs: <View style={styles.ownerActions}>
          <Row c={c} label="View as Tika" onPress={openVisitor} />
          <MomentsStrip c={c} moments={sampleMoments} onOpen={() => open('owner-moments', 'My Moments')} />
        </View>,
        album: <View style={styles.ownerActions}><PhotoList c={c} items={[
          { id: 'weekend-album', photo: 10, name: 'Weekend finds', detail: '3 saved photos' },
        ]} /></View>,
      }}
    />;
    if (ownerPage.page === 'privacy') return <PrivacyPage c={c} prefs={privacy} setPrefs={setPrivacy}
      back={closeOwnerPage} more={() => open('visibility', 'What Tika can see')} />;
    if (ownerPage.id === 'edit-bio') return <MemberProfileField c={c} dark={dark} field="bio" lock={editLock}
      account={{
        identity, name: identity.nickname, createdAt: null, wantissNumber: sampleMember.wantissId,
        avatarUrl: null, genderChoice: null, genderPublic: false, birthdayPublic: false,
        signatureInk: null, following: sampleMember.following, followers, friends: null, unavailable: false,
      }}
      save={async (_field, bio) => { setIdentity(previous => ({ ...previous, bio })); }}
      back={() => setOwnerPage({ id: 'edit', page: 'edit' })} />;
    if (ownerPage.page === 'edit') return <Page c={c} title="Edit profile" back={closeOwnerPage}>
      <Text style={[styles.label, { color: c.ink }]}>Nickname</Text>
      <TextInput accessibilityLabel="Nickname" value={identity.nickname}
        onChangeText={nickname => setIdentity(previous => ({ ...previous, nickname }))} maxLength={40}
        style={[s.input, { color: c.ink, borderColor: c.line }]} />
      <Row c={c} label="Self-introduction" value={identity.bio}
        onPress={() => open('edit-bio', 'Self-introduction')} />
      <Pill c={c} selected label="Done" onPress={closeOwnerPage} />
    </Page>;
    if (ownerPage.page === 'media') return <ProfileWorkMedia c={c} t={english} back={closeOwnerPage} pick={pickPhoto}
      canvas={() => openCompose({ startWith: 'canvas' })} write={() => openCompose({})}
      drafts={()=>open('preview-drafts','Drafts')} error={pickerError} />;
    if(ownerPage.id==='preview-drafts')return <Page c={c} title="Drafts" back={closeOwnerPage}>
      <Text style={{color:c.muted}}>{drafts.length} of 5 drafts</Text>
      {drafts.map(draft=><View key={draft.id}>
        <Row c={c} label={draft.input.caption||'Untitled work'} onPress={()=>openCompose(draft.input,draft.id)}/>
        <Pill c={c} label="Delete draft" onPress={()=>setDrafts(previous=>previous.filter(item=>item.id!==draft.id))}/>
      </View>)}
      {drafts.length<5?<Pill c={c} label="Create a work" onPress={createWork}/>:null}
    </Page>;
    if (ownerPage.page === 'compose' && compose) return <WorkComposer c={c} t={english} input={compose.input}
      signature={samplePosts[0].signature} save={saveSample} back={closeOwnerPage} />;
    if (ownerPage.page === 'detail') {
      const post = posts.find(item => item.id === ownerPage.post);
      return <Page c={c} title={post?.title || 'Work'} back={closeOwnerPage}>
        {post ? <>
          <DetailPhoto image={profilePostImage(post)} signature={post.signature} color={post.signatureColor} />
          <Text style={[styles.label, { color: c.ink }]}>{post.private ? 'Only you can see this item' : 'Shared item'}</Text>
          {post.id.startsWith('work-') ? <Pill c={c} label={post.private ? 'Share work in preview' : 'Keep work private'}
            onPress={() => setPosts(previous => previous.map(item => item.id === post.id ? { ...item, private: !item.private } : item))} /> : null}
        </> : null}
      </Page>;
    }
    if (ownerPage.id === 'owner-moments') return <Page c={c} title="My Moments" back={closeOwnerPage}>
      <MomentFeed c={c} moments={sampleMoments} />
    </Page>;
    if (ownerPage.id === 'wish-recognition') return <Page c={c} title="Gift activity" back={closeOwnerPage}>
      <PhotoList c={c} items={sampleGifts[ownerPage.giftDirection === 'Granted' ? 'granted' : 'received']} />
      <Pill c={c} label="My wishlist" onPress={() => open('wishlist', 'My wishlist')} />
    </Page>;
    if (ownerPage.id === 'wishlist') return <Page c={c} title="My wishlist" back={closeOwnerPage}>
      <PhotoList c={c} items={sampleWishes} />
    </Page>;
    if (ownerPage.id === 'visibility') return <Page c={c} title="What Tika can see" back={closeOwnerPage}>
      <Text style={[styles.label, { color: c.ink }]}>{visibleMoments.length} Moments and {visibleWorks.length} Works</Text>
      <Pill c={c} selected label="View as Tika" onPress={openVisitor} />
    </Page>;
    if (ownerPage.id === 'manage') return <Page c={c} title="Manage works" back={closeOwnerPage}>
      <Row c={c} label={privateOnly ? 'Show all works' : 'View private works only'} onPress={() => {
        setTab('Works'); setSelected([]); setPrivateOnly(!privateOnly); closeOwnerPage();
      }} />
      <Row c={c} label="Batch management" onPress={() => {
        setTab('Works'); setSelected([]); setBatch(true); closeOwnerPage();
      }} />
    </Page>;
    return <Page c={c} title={ownerPage.title ?? 'Creator center'} back={closeOwnerPage}>
      <Row c={c} label="Create a work" onPress={createWork} />
      <Row c={c} label="My works" value={String(filterPosts(posts, 'Works').length)}
        onPress={() => { setTab('Works'); setPrivateOnly(false); closeOwnerPage(); }} />
      <Row c={c} label="Private works" value={String(filterPosts(posts, 'Works', true).length)}
        onPress={() => { setTab('Works'); setPrivateOnly(true); closeOwnerPage(); }} />
      <Row c={c} label="My Moments" value={String(sampleMoments.length)} onPress={() => open('owner-moments', 'My Moments')} />
      <Row c={c} label="My wishlist" onPress={() => open('wishlist', 'My wishlist')} />
      <Row c={c} label="View as Tika" onPress={openVisitor} />
    </Page>;
  }

  function renderVisitor() {
    const name = identity.nickname.trim() || sampleMember.identity.nickname;
    const follow = <Pill c={c} selected={following} label={following ? 'Following' : 'Follow'}
      onPress={() => setFollowing(value => !value)} />;
    if (visitorPage === 'connections') return <Page c={c} title="Tika’s Connections" back={openOwner}>
      <Text style={[styles.heading, { color: c.ink }]}>Friends</Text>
      <View style={styles.identity}>
        <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + name + '’s profile'}
          onPress={() => setVisitorPage('profile')} style={[styles.identity, styles.flex]}>
          <Image source={sampleMember.avatar} style={styles.listPhoto} />
          <Text style={[styles.label, styles.flex, { color: c.ink }]}>{name}</Text>
        </Pressable>
        {follow}
      </View>
    </Page>;
    if (visitorPage === 'message') return <Page c={c} title={name} back={() => setVisitorPage('profile')}>
      <PhotoList c={c} items={[{ id: 'coffee-thread', photo: 10, name: 'Tika', detail: 'Where did you get that coffee in your Moment?' }]} />
      <Text style={[styles.detail, { color: c.muted }]}>“At the Saturday market. I shared my favorite stops in Works!”</Text>
    </Page>;
    return <Page c={c} title={visitorPage === 'wishlist' ? 'Wishlist' : visitorPage === 'profile' ? 'Profile' :
      visitorPage === 'moments' ? 'Moments' : 'Gift activity'}
      back={() => setVisitorPage(visitorPage === 'profile' ? 'connections' : 'profile')}>
      <View style={styles.identity}>
        <Image source={sampleMember.avatar} style={styles.avatar} />
        <View style={styles.flex}>
          <Text style={[styles.name, { color: c.ink }]}>{name}</Text>
          <Text style={[styles.detail, { color: c.muted }]}>Wantiss ID · {sampleMember.wantissId}</Text>
        </View>
        {follow}
      </View>
      <View style={styles.stats}>
        <Text style={[styles.detail, { color: c.ink }]}>{followers} followers · {sampleMember.following} following · {visibleMoments.length} moments</Text>
        <WishRecognitionIcons {...sampleMember.recognition} compact
          onExplain={direction => setVisitorPage(direction ?? 'received')} />
      </View>
      {visitorPage === 'profile' ? <>
        <Row c={c} label="Message" onPress={() => setVisitorPage('message')} />
        <View style={[styles.section, { borderTopColor: c.line }]}>
          <Text style={[styles.detail, { color: c.muted }]}>About</Text>
          <Text style={[styles.label, { color: c.ink }]}>{identity.bio || 'No bio added yet'}</Text>
        </View>
        <View style={[styles.section, { borderTopColor: c.line }]}>
          <Text style={[styles.detail, { color: c.muted }]}>Connection</Text>
          <Text style={[styles.label, { color: c.ink }]}>Friends</Text>
        </View>
        {visibleMoments.length ? <MomentsStrip c={c} moments={visibleMoments} onOpen={() => setVisitorPage('moments')} />
          : <Text style={[styles.detail, { color: c.muted }]}>No visible moments yet</Text>}
        <Row c={c} label="Wishlist" onPress={() => setVisitorPage('wishlist')} />
        {visibleWorks.length ? <ProfileWorksGallery
          c={c} t={english}
          works={visibleWorks.map(work => ({
            id: work.id, caption: work.title, image: profilePostImage(work),
            signature: work.signature, signatureColor: work.signatureColor,
            automaticSignature: work.signatureChoice === 'auto',
          }))}
          activity={{
            selected: (id, kind) => !!visitorWorkSelections[id + ':' + kind],
            toggle: (id, kind, selected) => setVisitorWorkSelections(previous => ({
              ...previous, [id + ':' + kind]: selected,
            })),
            reaction: id => visitorReactions[id] ?? null,
            react: (id, reaction) => setVisitorReactions(previous => ({ ...previous, [id]: reaction ?? undefined })),
          }}
        /> : <Text style={[styles.detail, { color: c.muted }]}>No visible works yet</Text>}
      </> : visitorPage === 'moments' ? <MomentFeed c={c} moments={visibleMoments} />
        : visitorPage === 'wishlist' ? <PhotoList c={c} items={sampleWishes} />
        : <PhotoList c={c} items={sampleGifts[visitorPage].map(gift => ({ ...gift, detail: 'Shared gift' }))} />}
    </Page>;
  }

  return <View style={[styles.host, { backgroundColor: c.bg }]}>
    <StatusBar style={dark ? 'light' : 'dark'}/>
    <View style={[styles.device, { backgroundColor: c.surface }]}>
      <View style={[styles.switcher, { backgroundColor: c.surface, borderBottomColor: c.line, paddingTop: insets.top + 7 }]}>
        <View style={styles.switcherMeta}>
          <Text style={[styles.detail, { color: c.muted }]}>Sample profile</Text>
          <Pill c={c} label={dark ? 'Light mode' : 'Dark mode'} onPress={() => setDark(value => !value)} />
        </View>
        <View style={styles.switcherRow}>
          <Pill c={c} label="You · Creator center" selected={view === 'owner'} onPress={openOwner} />
          <Pill c={c} label="Tika · Social profile" selected={view === 'visitor'} onPress={openVisitor} />
        </View>
      </View>
      <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>
        {view === 'owner' ? renderOwner() : renderVisitor()}
        {view === 'owner' && !ownerPage && batch && selected.length ? <View style={styles.deleteSelection}>
          <Pill c={c} selected label={`Delete selected (${selected.length})`} onPress={() => setConfirmDelete(true)} />
        </View> : null}
        {showShare ? <ShareProfileSheet c={c} close={() => setShowShare(false)} /> : null}
        {confirmDelete ? <DeleteWorksSheet c={c} count={selected.length} busy={false}
          close={() => setConfirmDelete(false)} confirm={() => {
            setPosts(previous => previous.filter(post => !selected.includes(post.id)));
            setSelected([]); setBatch(false); setConfirmDelete(false);
          }} /> : null}
      </SafeAreaInsetsContext.Provider>
    </View>
  </View>;
}

function Page({ c, title, back, children }: { c: Palette; title: string; back: () => void; children: ReactNode }) {
  return <View style={[styles.flex, { backgroundColor: c.surface }]}>
    <Header c={c} title={title} back={back} />
    <ScrollView key={title} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>{children}</ScrollView>
  </View>;
}

function MomentsStrip({ c, moments, onOpen }: { c: Palette; moments: readonly Moment[]; onOpen: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="View all Moments" onPress={onOpen}
    style={({ pressed }) => [styles.section, { borderTopColor: c.line }, pressed && styles.pressed]}>
    <Text style={[styles.heading, { color: c.ink }]}>Moments</Text>
    <View style={styles.strip}>
      {moments.slice(0, 5).map(moment => <View key={moment.id} style={styles.thumbnail}>
        <Image source={photos[moment.photo]} style={[StyleSheet.absoluteFill,styles.framedImage]} />
      </View>)}
    </View>
  </Pressable>;
}

function MomentFeed({ c, moments }: { c: Palette; moments: readonly Moment[] }) {
  return <View style={styles.feed}>
    {moments.map(moment => <View key={moment.id} style={styles.moment}>
      <DetailPhoto image={photos[moment.photo]} />
      <Text style={[styles.label, { color: c.ink }]}>{moment.caption}</Text>
      <Text style={[styles.detail, { color: c.muted }]}>{moment.day}{moment.private ? ' · Only you' : ''}</Text>
    </View>)}
  </View>;
}

function DetailPhoto({ image, signature, color }: { image?: ImageSourcePropType; signature?: string; color?: string }) {
  if (!image) return <CreatorSignature path={signature} color={color} opacity={workSignatureOpacity} inline />;
  return <View style={styles.detailPhoto}>
    <Image source={image} style={[StyleSheet.absoluteFill,styles.framedImage]} />
    <CreatorSignature path={signature} color={color} opacity={workSignatureOpacity}/>
  </View>;
}

function PhotoList({ c, items }: { c: Palette; items: readonly { id: string; photo?: number; image?: ImageSourcePropType; name: string; detail: string }[] }) {
  return <View style={styles.list}>
    {items.map(item => <View key={item.id} style={[styles.photoRow, { borderBottomColor: c.line }]}>
      {item.image || item.photo !== undefined ? <Image source={item.image ?? photos[item.photo ?? 0]} style={styles.listPhoto} /> : null}
      <View style={styles.flex}>
        {item.name ? <Text style={[styles.label, { color: c.ink }]}>{item.name}</Text> : null}
        <Text style={[styles.detail, { color: c.muted }]}>{item.detail}</Text>
      </View>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  deleteSelection: { position: 'absolute', bottom: 18, alignSelf: 'center' },
  host: { flex: 1, alignItems: 'center' },
  device: { flex: 1, width: '100%', maxWidth: 480 },
  switcher: { gap: 6, paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  switcherMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switcherRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ownerActions: { paddingHorizontal: 14, paddingBottom: 9 },
  body: { padding: 16, gap: 14, paddingBottom: 48 },
  flex: { flex: 1, minWidth: 0 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 70, height: 70, borderRadius: 18 },
  name: { fontSize: 22, fontWeight: '600' },
  stats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 8 },
  section: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 8 },
  heading: { fontSize: 17, fontWeight: '500' },
  label: { fontSize: 14 },
  detail: { fontSize: 12, lineHeight: 18 },
  strip: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  thumbnail: { flex: 1, maxWidth: '20%', minWidth: 0, aspectRatio: 1, borderRadius: 5, overflow: 'hidden' },
  feed: { gap: 16 },
  moment: { gap: 5 },
  detailPhoto: { width: '100%', aspectRatio: 4 / 3, borderRadius: 8, overflow: 'hidden' },
  framedImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  list: { gap: 1 },
  photoRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  listPhoto: { width: 48, height: 48, borderRadius: 6 },
  pressed: { opacity: 0.7 },
});
