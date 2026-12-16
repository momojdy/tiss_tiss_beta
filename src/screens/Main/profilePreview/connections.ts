import { supabase } from '../../../lib/supabase';
import {isCreatorNotice,type CreatorNoticeKind} from './creator-insights';

export const connectionTabs = ['followers', 'following', 'friends'] as const;
export type ConnectionTab = typeof connectionTabs[number];
export type ConnectionAction = 'request' | 'accept' | 'decline' | 'cancel' | 'follow' | 'unfollow';

export type ConnectionPerson = {
  id: string;
  name: string | null;
  avatar_url: string | null;
  bio: string | null;
  wantiss_number: string | null;
  membership_tier: string | null;
  friendship: 'none' | 'sent' | 'received' | 'friends';
  following: boolean;
  follower: boolean;
};

export type ConnectionCounts = Record<ConnectionTab, number>;
export type ConnectionNotice = {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  notification_type: 'connection_follow' | 'friend_request' | 'friend_accepted' | CreatorNoticeKind;
  work_id?: string | null;
  work_count?: number | null;
  read: boolean;
  created_at: string;
};
export const connectionPageSize = 40;
let useLegacyConnectionsUntil = 0;
export const connectionNotificationFilter =
  'and(feature_name.eq.messages,notification_type.in.(friend_request,friend_accepted)),and(vendor_id.is.null,feature_name.eq.connections,notification_type.eq.connection_follow),and(vendor_id.is.null,feature_name.eq.creator,notification_type.in.(creator_work_liked,creator_work_collected,creator_work_comment,creator_work_comment_liked))';

export type ConnectionCursor = {connected_at: string; member_id: string};
type LegacyMember = ConnectionCursor & {display_name: string; avatar_url: string | null};
type RelationshipRow = {requester_id: string; recipient_id: string; status: string};
type ConnectionsPage = {people: ConnectionPerson[]; counts: ConnectionCounts | null; hasMore: boolean; cursor?: ConnectionCursor};

const missingFunction = (error: {code?: string}) => error.code === 'PGRST202' || error.code === '42883';
export class ConnectionsBackendPending extends Error {}

export async function readMessageDisplayProfiles() {
  const result = await supabase.rpc('wantiss_message_display_profiles');
  if (result.error && missingFunction(result.error)) return supabase.rpc('wantiss_message_contact_profiles');
  return result;
}

export async function currentConnectionViewer() {
  const {data, error} = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('Sign in required');
  return data.user.id;
}

function legacyPerson(id: string, name: string | null, avatar_url: string | null): ConnectionPerson {
  return {id, name, avatar_url, bio: null, wantiss_number: null, membership_tier: null, friendship: 'none', following: false, follower: false};
}

export async function readConnections(kind: ConnectionTab | 'person', offset = 0, person?: string, cursor?: ConnectionCursor): Promise<ConnectionsPage> {
  if (Date.now() >= useLegacyConnectionsUntil) {
    const {data, error} = await supabase.rpc('wantiss_connections', {
      p_kind: kind, p_offset: offset, p_person: person ?? null,
    });
    if (!error) return {...data, hasMore: data.people.length === connectionPageSize};
    if (!missingFunction(error)) throw error;
    useLegacyConnectionsUntil = Date.now() + 60_000;
  }

  if (kind === 'person') {
    const {data: contacts, error: contactError} = await readMessageDisplayProfiles();
    if (contactError) throw contactError;
    const contact = (contacts ?? []).find((row: {id:string}) => row.id === person);
    return {people: contact ? [{...legacyPerson(contact.id, contact.full_name, contact.avatar_url), wantiss_number: contact.wantiss_number}] : [], counts: null, hasMore: false};
  }

  const viewer = await currentConnectionViewer();
  const {data: legacy, error: legacyError} = await supabase.rpc('wantiss_my_member_connections', {
    p_kind: kind, p_after_at: cursor?.connected_at ?? null, p_after_member: cursor?.member_id ?? null,
  });
  if (legacyError) throw legacyError;
  const rows = ((legacy ?? []) as LegacyMember[]).slice(0, 30);
  if (!rows.length) return {people: [], counts: null, hasMore: false};
  const ids = rows.map(row => row.member_id);
  const [{data: relationships, error: friendError}, {data: follows, error: followError}] = await Promise.all([
    supabase.from('user_friendships').select('requester_id,recipient_id,status')
      .in('requester_id', [viewer, ...ids]).in('recipient_id', [viewer, ...ids]).in('status', ['accepted','pending','blocked']),
    supabase.from('wantiss_follows').select('followed_id').eq('follower_id', viewer).in('followed_id', ids),
  ]);
  if (friendError || followError) throw friendError || followError;
  const following = new Set((follows ?? []).map(edge => edge.followed_id));
  const byPeer = new Map<string, RelationshipRow[]>();
  for (const relation of relationships ?? []) {
    const peer = relation.requester_id === viewer ? relation.recipient_id : relation.recipient_id === viewer ? relation.requester_id : null;
    if (peer) byPeer.set(peer, [...(byPeer.get(peer) ?? []), relation]);
  }
  const people = rows.flatMap(row => {
    const relationships = byPeer.get(row.member_id) ?? [];
    if (relationships.some(relation => relation.status === 'blocked')) return [];
    return [{...legacyPerson(row.member_id, row.display_name, row.avatar_url),
      friendship: friendshipState(relationships, viewer), following: following.has(row.member_id), follower: kind === 'followers'}];
  });
  return {people, counts: null, hasMore: legacy.length > 30, cursor: rows.at(-1)};
}

export async function changeConnection(person: string, action: ConnectionAction) {
  const {error} = await supabase.rpc('wantiss_connection_action', {p_person: person, p_action: action});
  if (!error) return;
  if (!missingFunction(error)) throw error;
  if (action === 'accept') throw new ConnectionsBackendPending();

  const viewer = await currentConnectionViewer();
  const {blocked, friendship} = await readConnectionRelationship(viewer, person);
  if (blocked && action !== 'unfollow') throw new Error('Connection unavailable');
  if (action === 'request' && friendship !== 'none') return;
  let result;
  switch (action) {
    case 'follow':
      result = await supabase.from('wantiss_follows').insert({follower_id: viewer, followed_id: person});
      if (result.error?.code === '23505') return;
      break;
    case 'unfollow':
      result = await supabase.from('wantiss_follows').delete().eq('follower_id', viewer).eq('followed_id', person);
      break;
    case 'request':
      result = await supabase.from('user_friendships').insert({requester_id: viewer, recipient_id: person, status: 'pending'});
      break;
    case 'cancel':
      result = await supabase.from('user_friendships').delete().eq('requester_id', viewer).eq('recipient_id', person).eq('status', 'pending');
      break;
    case 'decline':
      result = await supabase.from('user_friendships').update({status: 'declined'}).eq('requester_id', person).eq('recipient_id', viewer).eq('status', 'pending');
      break;
  }
  if (result.error) throw result.error;
}

export async function readConnectionNotifications(offset?: number) {
  const {data, error} = await supabase.rpc('wantiss_connection_notifications', {
    p_offset: offset ?? 0, p_include_items: offset !== undefined,
  });
  if (!error) return data as {items: ConnectionNotice[]; unread: number};
  if (!missingFunction(error)) throw error;
  const viewer = await currentConnectionViewer();
  const query = () => supabase.from('notifications');
  const unread = query().select('id', {count:'exact', head:true})
    .eq('user_id', viewer).or(connectionNotificationFilter).eq('read', false);
  if (offset === undefined) {
    const result = await unread;
    if (result.error) throw result.error;
    return {items: [], unread: result.count ?? 0};
  }
  const [count, page] = await Promise.all([unread, query().select('id,created_at,read,notification_type,metadata')
    .eq('user_id', viewer).or(connectionNotificationFilter).order('created_at', {ascending:false})
    .order('id').range(offset,offset+connectionPageSize-1)]);
  if (count.error || page.error) throw count.error || page.error;
  const {data: contacts} = await readMessageDisplayProfiles();
  const names = new Map<string, string>((contacts ?? []).map((row: {id:string; full_name:string}) => [row.id,row.full_name]));
  const items = (page.data ?? []).map(row => {
    const sender = row.metadata?.sender_id;
    const actor_id = typeof sender === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sender) ? sender : null;
    return {id: row.id, created_at: row.created_at, read: row.read, notification_type: row.notification_type,
      actor_id, actor_name: actor_id ? names.get(actor_id) ?? null : null,
      work_id: row.metadata?.work_id, work_count: row.metadata?.count} as ConnectionNotice;
  });
  return {items, unread: count.count ?? 0};
}

export async function markConnectionNotification(id: string) {
  const {data: auth, error: authError} = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) return;
  const {error} = await supabase.from('notifications')
    .update({read: true, updated_at: new Date().toISOString()})
    .eq('id', id).eq('user_id', auth.user.id).or(connectionNotificationFilter);
  if (error) throw error;
}

function friendshipState(relationships: {status:string; requester_id:string}[], viewer: string): ConnectionPerson['friendship'] {
  const relation = relationships.find(row => row.status === 'accepted') ?? relationships.find(row => row.status === 'pending');
  return relation?.status === 'accepted' ? 'friends'
    : relation?.status === 'pending' ? (relation.requester_id === viewer ? 'sent' : 'received') : 'none';
}

export async function readConnectionRelationship(viewer: string, person: string) {
  const [{data:relationships, error:friendError}, {data:follow, error:followError}] = await Promise.all([
    supabase.from('user_friendships').select('requester_id,status')
      .or('and(requester_id.eq.'+viewer+',recipient_id.eq.'+person+'),and(requester_id.eq.'+person+',recipient_id.eq.'+viewer+')')
      .in('status', ['accepted', 'pending', 'blocked']),
    supabase.from('wantiss_follows').select('follower_id').eq('follower_id', viewer).eq('followed_id', person).maybeSingle(),
  ]);
  if (friendError || followError) throw friendError || followError;
  return {friendship: friendshipState(relationships ?? [], viewer), following: !!follow, blocked: !!relationships?.some(row => row.status === 'blocked')};
}

let notificationSubscription = 0;
export function watchConnectionNotifications(refresh: () => void) {
  let active = true;
  let channel: ReturnType<typeof supabase.channel> | undefined;
  void supabase.auth.getUser().then(({data}) => {
    if (!active || !data.user) return;
    channel = supabase.channel('connection-notifications-' + data.user.id + '-' + (++notificationSubscription))
      .on('postgres_changes', {event:'*', schema:'public', table:'notifications', filter:'user_id=eq.'+data.user.id}, change => {
        const row = change.new as Partial<{feature_name:string; notification_type:string}>;
        if ((row.feature_name === 'creator' && isCreatorNotice(row.notification_type)) ||
          (row.feature_name === 'connections' && row.notification_type === 'connection_follow') ||
          (row.feature_name === 'messages' && (row.notification_type === 'friend_request' || row.notification_type === 'friend_accepted'))) refresh();
      }).subscribe();
  }).catch(() => {});
  return () => {active = false; if (channel) void supabase.removeChannel(channel);};
}
