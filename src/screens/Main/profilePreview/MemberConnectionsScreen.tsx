import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, AppState, FlatList, Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {
  changeConnection, ConnectionsBackendPending, currentConnectionViewer, connectionPageSize, connectionTabs, markConnectionNotification, readConnectionNotifications,
  readConnectionRelationship, readConnections, readFollowingMoments, watchConnectionNotifications, type ConnectionAction, type ConnectionCounts, type ConnectionCursor, type ConnectionMoment,
  type ConnectionNotice, type ConnectionPerson, type ConnectionTab,
} from './connections';
import PublicBuyerProfileScreen from '../mainPublicBuyerProfileScreen';
import {Empty, Glyph, Header, type Palette} from './profilePrimitives';

function tabLabel(tab: ConnectionTab, t: (source: string) => string) {
  switch (tab) {
    case 'followers': return t('Followers');
    case 'following': return t('Following');
    case 'friends': return t('Friends');
  }
}

function Button({label, onPress, c, disabled, emphasized}: {
  label:string; onPress:()=>void; c:Palette; disabled?:boolean; emphasized?:boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled: !!disabled}} disabled={disabled} onPress={onPress}
    style={({pressed}) => [styles.action, {backgroundColor: emphasized ? c.pink : c.raised, opacity: pressed || disabled ? 0.55 : 1}]}>
    <Text style={[styles.actionText, {color: emphasized ? c.accent : c.ink}]}>{label}</Text>
  </Pressable>;
}

function personLabel(person:ConnectionPerson, t: (source: string) => string) {
  return person.name?.trim() || t('Wantiss member');
}

function PersonRow({person, c, onOpen, onAction, busy}: {
  person:ConnectionPerson; c:Palette; onOpen:()=>void; onAction:(action:ConnectionAction)=>void; busy:boolean;
}) {
  const {t} = useWantissLanguage();
  const name = personLabel(person, t);
  const friendship = person.friendship;
  return <View style={[styles.personRow, {backgroundColor:c.surface, borderBottomColor:c.line}]}>
    <Pressable accessibilityRole="button" onPress={onOpen} style={styles.personIdentity} testID={'connection-person-' + person.id}>
      <View style={[styles.avatar, {backgroundColor:c.pink}]}>
        {person.avatar_url ? <Image source={{uri:person.avatar_url}} style={styles.avatarImage}/> : <Glyph name="users" color={c.accent} size={21}/>}
      </View>
      <View style={styles.nameColumn}>
        <Text style={[styles.name, {color:c.ink}]}>{name}</Text>
        {friendship === 'friends' ? <Text style={[styles.secondary, {color:c.muted}]}>{tabLabel('friends', t)}</Text> : null}
      </View>
      <Glyph name="next" color={c.muted} size={15}/>
    </Pressable>
    <ConnectionActions person={person} c={c} onAction={onAction} busy={busy}/>
  </View>;
}

function ConnectionActions({person, c, onAction, busy, onProfile = false}: {
  person:ConnectionPerson; c:Palette; onAction:(action:ConnectionAction)=>void; busy:boolean; onProfile?:boolean;
}) {
  const {t}=useWantissLanguage();
  const friendship=person.friendship;
  return <View style={[styles.actions, onProfile && styles.profileActions]}>
      {friendship === 'none' ? <Button c={c} emphasized disabled={busy}
        label={t('Add friend')} onPress={() => onAction('request')}/> : null}
      {friendship === 'received' ? <>
        <Button c={c} emphasized disabled={busy} label={t('Accept')} onPress={() => onAction('accept')}/>
        <Button c={c} disabled={busy} label={t('Decline')} onPress={() => onAction('decline')}/>
      </> : null}
      {friendship === 'sent' ? <Text style={[styles.secondary, {color:c.muted}]}>{t('Request sent')}</Text> : null}
      <Button c={c} disabled={busy} label={person.following
        ? t('Unfollow')
        : t('Follow')} onPress={() => onAction(person.following ? 'unfollow' : 'follow')}/>
    </View>;
}

type Row = {kind:'person'; item:ConnectionPerson} | {kind:'notice'; item:ConnectionNotice} | {kind:'moment'; item:ConnectionMoment};
type ViewMode = 'people' | 'notices' | 'feed';

export default function ConnectionsScreen({c, mode = 'people', initialTab, active, onBack, onOpenPerson, onOpenNotifications, onOpenFeed}: {
  c: Palette; mode?: ViewMode; initialTab: ConnectionTab; active: boolean; onBack: () => void;
  onOpenPerson: (id: string, person?: ConnectionPerson) => void; onOpenNotifications: () => void; onOpenFeed: () => void;
}) {
  const {locale, t} = useWantissLanguage();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(initialTab);
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<ConnectionCounts | null>(null);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<'generic'|'backend'|null>(null);
  const cursor = useRef<ConnectionCursor | undefined>(undefined);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const actionInProgress = useRef(false);
  const request = useRef(0);
  const invalidate = useCallback(() => {request.current += 1;}, []);
  const refreshBadge = useCallback(async () => {
    try {setUnread((await readConnectionNotifications()).unread);} catch {/* The activity page can retry. */}
  }, []);
  const load = useCallback(async (offset = 0, more = false) => {
    const current = ++request.current;
    setLoading(true);
    setError(null);
    try {
      let items:Row[];
      let pageHasMore: boolean | undefined;
      if (mode === 'people') {
        const result = await readConnections(tab, offset, undefined, more ? cursor.current : undefined);
        if (request.current !== current) return;
        setCounts(result.counts);
        cursor.current = result.cursor;
        pageHasMore = result.hasMore;
        items = result.people.map(item => ({kind:'person', item}));
      } else if (mode === 'notices') {
        const result = await readConnectionNotifications(offset);
        if (request.current !== current) return;
        setUnread(result.unread);
        items = result.items.map(item => ({kind:'notice', item}));
      } else {
        items = (await readFollowingMoments(offset)).map(item => ({kind:'moment', item}));
        if (request.current !== current) return;
      }
      setRows(previous => more ? [...previous, ...items.filter(row => !previous.some(other => other.item.id === row.item.id))] : items);
      setHasMore(pageHasMore ?? items.length === connectionPageSize);
    } catch (failure) {
      if (request.current === current) setError(failure instanceof ConnectionsBackendPending ? 'backend' : 'generic');
    } finally {
      if (request.current === current) setLoading(false);
    }
  }, [mode, tab]);
  const currentLoad = useRef(load);
  useEffect(() => {currentLoad.current = load;}, [load]);

  useEffect(() => {
    if (!active) return;
    let current = true;
    void Promise.resolve().then(() => {
      if (!current) return;
      void load();
      if (mode === 'people') void refreshBadge();
    });
    const interval = mode === 'people' ? setInterval(() => void refreshBadge(), 30_000) : undefined;
    const unwatch = mode === 'people' ? watchConnectionNotifications(() => void refreshBadge())
      : mode === 'notices' ? watchConnectionNotifications(() => void load()) : undefined;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void load();
        if (mode === 'people') void refreshBadge();
      }
    });
    return () => {current = false; invalidate(); clearInterval(interval); subscription.remove(); unwatch?.();};
  }, [active, invalidate, load, mode, refreshBadge]);

  async function act(id: string, action: ConnectionAction) {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setBusy(id);
    try {
      await changeConnection(id, action);
      await currentLoad.current();
    } catch (failure) {
      setError(failure instanceof ConnectionsBackendPending ? 'backend' : 'generic');
    } finally {
      actionInProgress.current = false;
      setBusy(null);
    }
  }

  async function openNotice(item: ConnectionNotice) {
    if (!item.read) {
      try {
        await markConnectionNotification(item.id);
        setRows(previous => previous.map(row => row.kind === 'notice' && row.item.id === item.id
          ? {...row, item: {...row.item, read: true}} : row));
      } catch {setError('generic');}
    }
    if (item.actor_id) onOpenPerson(item.actor_id, {id:item.actor_id,name:item.actor_name,avatar_url:null,bio:null,wantiss_number:null,membership_tier:null,friendship:'none',following:false,follower:false});
  }

  const title = mode === 'people' ? t('Connections')
    : mode === 'notices' ? t('Connection notifications')
    : t('Following feed');
  const bellLabel = unread
    ? t('Connection notifications, {count} unread').replace('{count}', String(unread))
    : t('Connection notifications');

  return <View testID={mode === 'people' ? 'member-connections' : undefined} style={[styles.page, {backgroundColor:c.bg}]}>
    <Header title={title} c={c} back={onBack}>
      {mode === 'people' ? <Pressable accessibilityRole="button" accessibilityLabel={bellLabel}
        onPress={onOpenNotifications} style={styles.bell} testID="connection-notifications">
        <Glyph name="bell" size={23} color={c.ink}/>
        {unread ? <View style={[styles.dot, {backgroundColor:c.accent, borderColor:c.surface}]}/> : null}
      </Pressable> : undefined}
    </Header>
    {mode === 'people' ? <View style={[styles.tabs, {backgroundColor:c.surface, borderBottomColor:c.line}]}>
      {connectionTabs.map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:tab === value}}
        onPress={() => {if (tab !== value) {invalidate(); setRows([]); setHasMore(false); setTab(value);}}}
        style={[styles.tab, {borderBottomColor:tab === value ? c.accent : 'transparent'}]}>
        <Text style={[styles.tabLabel, {color:tab === value ? c.accent : c.ink}]}>
          {tabLabel(value, t)}{counts ? ' ' + counts[value].toLocaleString(locale) : ''}
        </Text>
      </Pressable>)}
    </View> : null}
    {mode === 'people' && tab === 'following' ? <Pressable onPress={onOpenFeed} accessibilityRole="button"
      style={[styles.feedLink, {backgroundColor:c.surface, borderBottomColor:c.line}]}>
      <Glyph name="feed" size={20} color={c.accent}/>
      <Text style={[styles.name, {color:c.ink}]}>{t('Following feed')}</Text>
      <Glyph name="next" color={c.muted} size={16}/>
    </Pressable> : null}
    {error ? <View style={styles.error} accessibilityLiveRegion="polite">
      <Text style={[styles.name, {color:c.ink}]}>{error === 'backend' ? t('This action needs a server update.') : t('Could not update connections.')}</Text>
      <Button c={c} onPress={() => void load()} label={t('Try again')}/>
    </View> : null}
    <FlatList testID={mode === 'people' ? 'member-connections-' + tab : undefined} data={rows} keyExtractor={row => row.item.id} refreshing={loading && rows.length > 0}
      onRefresh={() => {void load(); if (mode === 'people') void refreshBadge();}}
      contentContainerStyle={{paddingBottom:insets.bottom+20}} renderItem={({item:row}) => {
        if (row.kind === 'person') return <PersonRow person={row.item} c={c} busy={busy !== null}
          onOpen={() => onOpenPerson(row.item.id, row.item)} onAction={action => void act(row.item.id, action)}/>;
        if (row.kind === 'moment') return <View style={[styles.activity, {backgroundColor:c.surface, borderBottomColor:c.line}]}>
          <Pressable accessibilityRole="button" onPress={() => onOpenPerson(row.item.author_id)}>
            <Text style={[styles.name, {color:c.accent}]}>{row.item.author_name || t('Wantiss member')}</Text>
          </Pressable>
          {row.item.imageUrl ? <Image source={{uri:row.item.imageUrl}} style={[styles.momentImage, {backgroundColor:c.raised}]}/> : null}
          {row.item.body ? <Text style={[styles.secondary, {color:c.ink}]}>{row.item.body}</Text> : null}
        </View>;
        const person = row.item.actor_name || t('Wantiss member');
        const label = row.item.notification_type === 'connection_follow'
          ? t('{name} started following you.').replace('{name}', String(person))
          : row.item.notification_type === 'friend_request'
            ? t('{name} sent you a friend request.').replace('{name}', String(person))
            : t('{name} accepted your friend request.').replace('{name}', String(person));
        return <Pressable accessibilityRole="button" onPress={() => void openNotice(row.item)}
          style={[styles.activity, {backgroundColor:row.item.read ? c.surface : c.pink, borderBottomColor:c.line}]}>
          <Text style={[styles.name, {color:c.ink}]}>{label}</Text>
          <Text style={[styles.secondary, {color:c.muted}]}>{new Date(row.item.created_at).toLocaleDateString(locale)}</Text>
        </Pressable>;
      }}
      ListEmptyComponent={loading ? <ActivityIndicator color={c.accent} style={styles.loading}/> : !error ?
        <Empty c={c} text={mode === 'notices' ? t('No connection notifications yet.')
          : mode === 'feed' ? t('No moments from people you follow yet.')
          : t('No people in this list yet.')}/> : null}
      ListFooterComponent={hasMore ? <View style={styles.more}><Button c={c} disabled={loading}
        label={t('Load more')} onPress={() => void load(rows.length,true)}/></View> : null}/>
  </View>;
}

export function ConnectionProfile({personId, initialPerson, c, onBack}: {personId:string; initialPerson?:ConnectionPerson; c:Palette; onBack:()=>void}) {
  const {t} = useWantissLanguage();
  const [person, setPerson] = useState<ConnectionPerson | null>(initialPerson??null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [relationshipReady, setRelationshipReady] = useState(false);
  useEffect(() => {
    let valid = true;
    void (async () => {
      try {
        const [result, viewer] = await Promise.all([
          readConnections('person', 0, personId).catch(() => null), currentConnectionViewer(),
        ]);
        const record = result?.people[0] ?? initialPerson;
        if (!record) return;
        const relation = await readConnectionRelationship(viewer, personId);
        if (valid && !relation.blocked) {
          setPerson({...record, friendship: relation.friendship, following: relation.following});
          setRelationshipReady(true);
        } else if (valid) setPerson(null);
      } catch {if (valid) setPerson(initialPerson ?? null);}
      finally {if (valid) setLoading(false);}
    })();
    return () => {valid = false;};
  }, [attempt, initialPerson, personId]);
  async function act(action: ConnectionAction) {
    if (!person || busy) return;
    setBusy(true);
    setError(null);
    try {
      await changeConnection(person.id,action);
      const relation = await readConnectionRelationship(await currentConnectionViewer(),person.id);
      setPerson({...person,friendship:relation.friendship,following:relation.following});
      setRelationshipReady(!relation.blocked);
    } catch (failure) {
      setError(failure instanceof ConnectionsBackendPending ? 'This action needs a server update.' : 'Could not update connections.');
    } finally {setBusy(false);}
  }
  if (person) return <PublicBuyerProfileScreen key={person.id} onBack={onBack} profile={{
    owner_user_id:person.id, display_name:person.name, avatar_url:person.avatar_url, bio:person.bio,
    wantiss_number:person.wantiss_number, membership_tier:person.membership_tier,
    membership_visibility:person.membership_tier ? 'public' : 'private',
  }} connectionActions={<>
    {relationshipReady ? <ConnectionActions person={person} c={c} busy={busy} onProfile onAction={action=>void act(action)}/> : null}
    {error ? <Text accessibilityLiveRegion="polite" style={[styles.secondary,{color:c.ink}]}>{t(error)}</Text> : null}
  </>}/>;

  return <View style={[styles.page, {backgroundColor:c.bg}]}>
    <Header title={t('Wantiss profile')} c={c} back={onBack}/>
    {loading ? <ActivityIndicator color={c.accent} style={styles.loading}/> : <>
      <Empty c={c} text={t('This profile is unavailable.')}/>
      <View style={styles.more}><Button c={c} onPress={() => {setLoading(true); setAttempt(x => x+1);}} label={t('Try again')}/></View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  page:{flex:1}, stats:{flexDirection:'row', gap:8, flexWrap:'wrap', flexShrink:1}, stat:{minHeight:40, justifyContent:'center'},
  compactStat:{minHeight:36, flexDirection:'row', gap:3, alignItems:'center', flexShrink:1},
  count:{fontSize:14,fontWeight:'600',fontVariant:['tabular-nums']}, statLabel:{fontSize:11, flexShrink:1},
  bell:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  dot:{position:'absolute',top:8,right:8,width:10,height:10,borderRadius:5,borderWidth:1.5},
  tabs:{flexDirection:'row',borderBottomWidth:StyleSheet.hairlineWidth}, tab:{flex:1,minHeight:48,justifyContent:'center',alignItems:'center',borderBottomWidth:2,paddingHorizontal:4},
  tabLabel:{fontSize:13,fontWeight:'600',textAlign:'center'}, personRow:{paddingHorizontal:16,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth},
  personIdentity:{flexDirection:'row',alignItems:'center',minHeight:48,gap:12}, nameColumn:{flex:1}, name:{fontSize:15,fontWeight:'600',flexShrink:1},
  avatar:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',overflow:'hidden'}, avatarImage:{width:44,height:44},
  secondary:{fontSize:13,lineHeight:19}, actions:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center',marginLeft:56},
  profileActions:{marginLeft:0,marginTop:16,justifyContent:'center'},
  action:{minHeight:40,borderRadius:14,paddingHorizontal:12,paddingVertical:6,alignItems:'center',justifyContent:'center'},
  actionText:{fontSize:13,fontWeight:'600'}, feedLink:{flexDirection:'row',alignItems:'center',gap:10,padding:16,borderBottomWidth:StyleSheet.hairlineWidth},
  activity:{padding:16,gap:8,borderBottomWidth:StyleSheet.hairlineWidth}, momentImage:{height:220,borderRadius:12,width:'100%'},
  error:{padding:12,gap:6,alignItems:'flex-start'}, more:{alignItems:'center',padding:12},loading:{padding:24},
});
