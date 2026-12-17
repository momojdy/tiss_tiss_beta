import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {
  changeConnection, ConnectionsBackendPending, connectionPageSize, connectionTabs, markConnectionNotification, readConnectionNotifications,
  readConnections, watchConnectionNotifications, type ConnectionAction, type ConnectionCounts, type ConnectionCursor,
  type ConnectionNotice, type ConnectionPerson, type ConnectionTab,
} from './connections';
import {Avatar, Empty, Glyph, Header, type Palette} from './profilePrimitives';
import {WorkActivityModal} from './CreatorAnalytics';
import {creatorNoticeLabel,isCreatorNotice,notifyWorkNoticeRead,watchWorkNoticeRead,workNoticeId} from './creator-insights';

function tabLabel(tab: ConnectionTab, t: (source: string) => string) {
  switch (tab) {
    case 'followers': return t('Followers');
    case 'following': return t('Following');
    case 'friends': return t('Friends');
  }
}

function Button({label, onPress, c, disabled}: {
  label:string; onPress:()=>void; c:Palette; disabled?:boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled: !!disabled}} disabled={disabled} onPress={onPress}
    style={({pressed}) => [styles.action, {backgroundColor: c.raised, opacity: pressed || disabled ? 0.55 : 1}]}>
    <Text style={[styles.actionText, {color: c.ink}]}>{label}</Text>
  </Pressable>;
}

function personLabel(person:ConnectionPerson, t: (source: string) => string) {
  return person.name?.trim() || t('Wantiss member');
}

function PersonRow({person, c, onOpen, onAction, busy}: {
  person:ConnectionPerson; c:Palette; onOpen:()=>void; onAction:(action:ConnectionAction)=>void; busy:boolean;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.memberconnectionsscreen");

  const {t} = useWantissLanguage();
  const name = personLabel(person, t);
  const {friendship, following} = person;
  const friendAction = friendship === 'none' ? 'request' : friendship === 'received' ? 'accept' : null;
  const status = friendship === 'friends' ? accountCopy("copy_bd104d1b98d0", t('Friends'))
    : friendship === 'sent' ? accountCopy("copy_a73f99f6bfc8", t('Request sent'))
    : friendship === 'received' ? accountCopy("copy_ce3bd0ce5671", t('Friend request received')) : null;
  return <View style={[styles.personRow, {backgroundColor:c.surface, borderBottomColor:c.line}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityHint={accountCopy("copy_b938ce273435", t('Opens this person’s profile'))}
      onPress={onOpen} style={styles.personIdentity} testID={'connection-person-' + person.id}>
      <Avatar c={c} size={44} uri={person.avatar_url}/>
      <View style={styles.nameColumn}>
        <Text numberOfLines={2} style={[styles.name, {color:c.ink}]}>{name}</Text>
        {status ? <Text numberOfLines={1} style={[styles.secondary, {color:c.muted}]}>{status}</Text> : null}
      </View>
    </Pressable>
    {friendAction ? <Pressable accessibilityRole="button" disabled={busy}
      accessibilityLabel={friendAction === 'request' ? accountCopy("copy_c1f872819746", t('Add friend')) : accountCopy("copy_c84a2937c47e", t('Accept friend request'))}
      onPress={() => onAction(friendAction)} style={({pressed}) => [styles.friendAction, {opacity:pressed || busy ? 0.55 : 1}]}
      testID={'connection-friend-' + person.id}>
      <Glyph name={friendAction === 'request' ? 'personAdd' : 'check'} color={c.accent} size={20}/>
    </Pressable> : null}
    <Pressable accessibilityRole="button" accessibilityLabel={following ? accountCopy("copy_778d568e8819", t('Unfollow')) : accountCopy("copy_641d1ef657bd", t('Follow'))} disabled={busy}
      onPress={() => onAction(following ? 'unfollow' : 'follow')} testID={'connection-follow-' + person.id}
      style={({pressed}) => [styles.followAction, {backgroundColor:following ? c.surface : c.pink, borderColor:c.line, opacity:pressed || busy ? 0.55 : 1}]}>
      <Text style={[styles.actionText, {color:c.accent, flexShrink:1}]}>{following ? accountCopy("copy_778d568e8819", t('Unfollow')) : accountCopy("copy_641d1ef657bd", t('Follow'))}</Text>
    </Pressable>
  </View>;
}

type Row = {kind:'person'; item:ConnectionPerson} | {kind:'notice'; item:ConnectionNotice};
type ViewMode = 'people' | 'notices';

export default function ConnectionsScreen({c, mode = 'people', initialTab, active, onBack, onOpenPerson, onOpenNotifications}: {
  c: Palette; mode?: ViewMode; initialTab: ConnectionTab; active: boolean; onBack: () => void;
  onOpenPerson: (id: string, person?: ConnectionPerson) => void; onOpenNotifications: () => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.memberconnectionsscreen");

  const {locale, t} = useWantissLanguage();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(initialTab);
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<ConnectionCounts | null>(null);
  const [unread, setUnread] = useState(0);
  const [openWork, setOpenWork] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<'generic'|'backend'|null>(null);
  const cursor = useRef<ConnectionCursor | undefined>(undefined);
  const cache = useRef<Partial<Record<ConnectionTab,{rows:Row[];next?:ConnectionCursor;more:boolean}>>>({});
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
        if (!more) cache.current[tab] = { rows: items, next: result.cursor, more: result.hasMore };
      } else {
        const result = await readConnectionNotifications(offset);
        if (request.current !== current) return;
        setUnread(result.unread);
        items = result.items.map(item => ({kind:'notice', item}));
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
    const unreadChanged = watchWorkNoticeRead(() => { if(mode==='people')void refreshBadge(); else void load(); });
    const unwatch = watchConnectionNotifications(mode === 'people' ? () => void refreshBadge() : () => void load());
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void load();
        if (mode === 'people') void refreshBadge();
      }
    });
    return () => {current = false; invalidate(); clearInterval(interval); subscription.remove(); unwatch(); unreadChanged();};
  }, [active, invalidate, load, mode, refreshBadge]);

  async function act(id: string, action: ConnectionAction) {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setBusy(id);
    try {
      await changeConnection(id, action);
      cache.current = {};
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
      } catch {setError('generic');return;}
    }
    if (isCreatorNotice(item.notification_type)) {
      const id = workNoticeId(item.work_id);
      if (!item.read) notifyWorkNoticeRead();
      if (id) setOpenWork(id);
      return;
    }
    if (item.actor_id) onOpenPerson(item.actor_id, {id:item.actor_id,name:item.actor_name,avatar_url:null,bio:null,wantiss_number:null,membership_tier:null,friendship:'none',following:false,follower:false});
  }

  const title = mode === 'people' ? accountCopy("copy_dc273117482b", t('Connections')) : accountCopy("copy_ddbdf3703ce6", t('Connection notifications'));
  const bellLabel = unread
    ? accountCopy("copy_725a32ac10cb", t('Connection notifications, {count} unread')).replace('{count}', String(unread))
    : accountCopy("copy_ddbdf3703ce6", t('Connection notifications'));

  return <View testID={mode === 'people' ? 'member-connections' : undefined} style={[styles.page, {backgroundColor:c.bg}]}>
    <Header title={title} c={c} backLabel={t('Back')} back={onBack}>
      {mode === 'people' ? <Pressable accessibilityRole="button" accessibilityLabel={bellLabel}
        onPress={onOpenNotifications} style={styles.bell} testID="connection-notifications">
        <Glyph name="bell" size={23} color={c.ink}/>
        {unread ? <View style={[styles.dot, {backgroundColor:c.accent, borderColor:c.surface}]}/> : null}
      </Pressable> : undefined}
    </Header>
    {mode === 'people' ? <View accessibilityRole="tablist" style={[styles.tabs, {backgroundColor:c.surface, borderBottomColor:c.line}]}>
      {connectionTabs.map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:tab === value}} aria-selected={tab === value}
        onPress={() => {
          if (tab === value) return;
          invalidate();
          const saved = cache.current[value];
          setRows(saved?.rows ?? []);
          cursor.current = saved?.next;
          setHasMore(saved?.more ?? false);
          setTab(value);
        }}
        style={[styles.tab, {borderBottomColor:tab === value ? c.accent : 'transparent'}]}>
        <Text style={[styles.tabLabel, {color:tab === value ? c.accent : c.ink}]}>
          {tabLabel(value, t)}{counts ? ' ' + counts[value].toLocaleString(locale) : ''}
        </Text>
      </Pressable>)}
    </View> : null}
    {error ? <View style={styles.error} accessibilityLiveRegion="polite">
      <Text style={[styles.name, {color:c.ink}]}>{error === 'backend' ? accountCopy("copy_5f513af2e1ad", t('This action needs a server update.')) : accountCopy("copy_a664aaee8cff", t('Could not update connections.'))}</Text>
      <Button c={c} onPress={() => void load()} label={accountCopy("copy_d8b8392e2c54", t('Try again'))}/>
    </View> : null}
    <FlatList testID={mode === 'people' ? 'member-connections-' + tab : undefined} data={rows} keyExtractor={row => row.item.id} refreshing={loading && rows.length > 0}
      onRefresh={() => {void load(); if (mode === 'people') void refreshBadge();}}
      contentContainerStyle={{paddingBottom:insets.bottom+20}} renderItem={({item:row}) => {
        if (row.kind === 'person') return <PersonRow person={row.item} c={c} busy={busy !== null}
          onOpen={() => onOpenPerson(row.item.id, row.item)} onAction={action => void act(row.item.id, action)}/>;
        const person = row.item.actor_name || accountCopy("copy_4d2cc51b3595", t('Wantiss member'));
        const kind=row.item.notification_type;
        const label = isCreatorNotice(kind) ? creatorNoticeLabel(kind,t,row.item.work_count,locale)
          : kind === 'connection_follow'
          ? accountCopy("copy_bb99a47fae47", t('{name} started following you.')).replace('{name}', String(person))
          : row.item.notification_type === 'friend_request'
            ? accountCopy("copy_0acba3eb5ecc", t('{name} sent you a friend request.')).replace('{name}', String(person))
            : accountCopy("copy_639ffa650390", t('{name} accepted your friend request.')).replace('{name}', String(person));
        return <Pressable accessibilityRole="button" onPress={() => void openNotice(row.item)}
          style={[styles.activity, {backgroundColor:row.item.read ? c.surface : c.pink, borderBottomColor:c.line}]}>
          <Text style={[styles.name, {color:!row.item.read&&isCreatorNotice(kind)?c.accent:c.ink}]}>{label}</Text>
          <Text style={[styles.secondary, {color:c.muted}]}>{new Date(row.item.created_at).toLocaleDateString(locale)}</Text>
        </Pressable>;
      }}
      ListEmptyComponent={loading ? <ActivityIndicator color={c.accent} style={styles.loading}/> : !error ?
        <Empty c={c} text={mode === 'notices' ? accountCopy("copy_bc0b62211959", t('No connection notifications yet.'))
          : accountCopy("copy_56412b443f4e", t('No people in this list yet.'))}/> : null}
      ListFooterComponent={hasMore ? <View style={styles.more}><Button c={c} disabled={loading}
        label={accountCopy("copy_ac8991ef0101", t('Load more'))} onPress={() => void load(rows.length,true)}/></View> : null}/>
    {openWork?<WorkActivityModal work={openWork} close={()=>setOpenWork(undefined)}/>:null}
  </View>;
}

const styles = StyleSheet.create({
  page:{flex:1},
  bell:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  dot:{position:'absolute',top:8,right:8,width:10,height:10,borderRadius:5,borderWidth:1.5},
  tabs:{flexDirection:'row',borderBottomWidth:StyleSheet.hairlineWidth}, tab:{flex:1,minHeight:48,justifyContent:'center',alignItems:'center',borderBottomWidth:2,paddingHorizontal:4},
  tabLabel:{fontSize:13,fontWeight:'600',textAlign:'center'},
  personRow:{flexDirection:'row',alignItems:'center',gap:6,minHeight:68,paddingHorizontal:16,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth},
  personIdentity:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',minHeight:48,gap:12},
  nameColumn:{flex:1,minWidth:0}, name:{fontSize:15,fontWeight:'600',flexShrink:1},
  secondary:{fontSize:13,lineHeight:19},
  friendAction:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  followAction:{minHeight:44,minWidth:76,maxWidth:'40%',borderWidth:1,borderRadius:10,paddingHorizontal:10,paddingVertical:5,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},
  action:{minHeight:44,borderRadius:10,paddingHorizontal:12,paddingVertical:6,alignItems:'center',justifyContent:'center'},
  actionText:{fontSize:13,fontWeight:'600'}, activity:{padding:16,gap:8,borderBottomWidth:StyleSheet.hairlineWidth},
  error:{padding:12,gap:6,alignItems:'flex-start'}, more:{alignItems:'center',padding:12},loading:{padding:24},
});
