import { supabase } from '../lib/supabase';
import { collectPages } from '../shared/inbox/unread';

async function unreadAccount() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Inbox session unavailable.');
  return userId;
}

export async function loadMessageUnreadCounts(expectedOwner?: string) {
  const owner = await unreadAccount();
  if (expectedOwner && owner !== expectedOwner) throw new Error('Inbox session changed.');
  const pageSize = 250;
  const rows = await collectPages<{ id: string; count: number }>(async after => {
    let request = supabase.rpc('wantiss_unread_message_counts', { p_expected_owner: owner })
      .order('conversation_id').limit(pageSize);
    if (after) request = request.gt('conversation_id', after);
    const { data, error } = await request;
    if (error || !Array.isArray(data)) return { data: null, error: error ?? new Error('Unread counts unavailable.') };
    return {
      error: null,
      data: data.map(row => {
        const count = Number(row.unread_count);
        if (typeof row.conversation_id !== 'string' ||
            (typeof row.unread_count !== 'number' && typeof row.unread_count !== 'string') ||
            !Number.isSafeInteger(count) || count < 1) throw new Error('Invalid unread count.');
        return { id: row.conversation_id, count };
      }),
    };
  }, pageSize);
  if (await unreadAccount() !== owner) throw new Error('Inbox session changed.');
  return new Map(rows.map(row => [row.id, row.count]));
}

type RefreshListener = () => void;
type AccountChannel = {
  channel?: ReturnType<typeof supabase.channel>;
  listeners: Set<RefreshListener>;
  closing: boolean;
};
const accountChannels = new Map<string, AccountChannel>();

function connectAccount(userId: string, entry: AccountChannel) {
  const channel = supabase.channel('wantiss:inbox:' + userId, { config: { private: true } });
  entry.channel = channel;
  const refresh = () => {
    if (entry.channel !== channel || entry.closing) return;
    for (const listener of entry.listeners) listener();
  };
  channel.on('broadcast', { event: 'cursor_changed' }, refresh).subscribe(status => {
    if (status === 'SUBSCRIBED') refresh();
  });
}

export function subscribeInboxCursorRefresh(userId: string, onRefresh: RefreshListener) {
  let entry = accountChannels.get(userId);
  if (!entry) {
    entry = { listeners: new Set(), closing: false };
    accountChannels.set(userId, entry);
  }
  const current = entry;
  const listener = () => onRefresh();
  current.listeners.add(listener);
  if (!current.channel && !current.closing) connectAccount(userId, current);

  return () => {
    if (!current.listeners.delete(listener) || current.listeners.size || !current.channel || current.closing) return;
    const channel = current.channel;
    current.closing = true;
    const complete = () => {
      current.closing = false;
      current.channel = undefined;
      if (current.listeners.size) connectAccount(userId, current);
      else accountChannels.delete(userId);
    };
    void supabase.removeChannel(channel).then(complete, complete);
  };
}

/** Refresh mounted inbox, signature menu and dock after a confirmed database write.
 * Realtime handles other devices; this avoids waiting for the local socket echo. */
export function notifyInboxReadChanged(userId:string){
  const entry=accountChannels.get(userId);
  if(entry)for(const listener of [...entry.listeners])listener();
}
