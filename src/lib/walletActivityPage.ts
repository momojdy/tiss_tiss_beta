import { supabase } from './supabase';

const PAGE_SIZE = 7;

export type WalletActivity = {
  id: string;
  activity_category: 'money' | 'points';
  source_feature: string;
  direction: string;
  money_amount: number | string | null;
  money_currency: string | null;
  points_amount: number | string | null;
  status: string | null;
  title: string;
  subtitle: string | null;
  reference_id: string | null;
  created_at: string;
};

type ActivityCursor = Pick<WalletActivity, 'created_at' | 'id' | 'activity_category'>;
export type WalletActivityPagePosition = { cursor: ActivityCursor } | { offset: number };

export async function readWalletActivityPage(owner: string, filter: string, position: WalletActivityPagePosition | null) {
  const requireOwner = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error || data.session?.user.id !== owner) throw new Error('Wallet session changed');
  };
  await requireOwner();
  const readOffset = (offset: number) => supabase.rpc('get_my_wallet_activity', {
    p_filter: filter, p_limit: PAGE_SIZE, p_offset: offset,
  });
  let offset = position && 'offset' in position ? position.offset : null;
  const cursor = position && 'cursor' in position ? position.cursor : null;
  let result = offset === null ? await supabase.rpc('get_my_wallet_activity_page', {
    p_expected_owner: owner,
    p_filter: filter,
    p_before_created_at: cursor?.created_at ?? null,
    p_before_id: cursor?.id ?? null,
    p_before_category: cursor?.activity_category ?? null,
  }) : await readOffset(offset);

  // During a staggered rollout, use the existing RPC if the new routine is absent.
  // Keep one pagination method for the life of the list.
  if (!position && result.error?.code === 'PGRST202') {
    await requireOwner();
    offset = 0;
    result = await readOffset(offset);
  }

  await requireOwner();
  const { data, error } = result;
  if (error || !Array.isArray(data) || data.length > PAGE_SIZE) {
    throw error ?? new Error('Invalid activity response');
  }
  const rows = data as WalletActivity[];
  const last = rows.at(-1);
  if (last && (!last.id || !Number.isFinite(Date.parse(last.created_at))
    || (last.activity_category !== 'money' && last.activity_category !== 'points'))) {
    throw new Error('Invalid activity position');
  }
  const next: WalletActivityPagePosition | null = rows.length < PAGE_SIZE || !last ? null
    : offset === null ? { cursor: last } : { offset: offset + rows.length };
  return { rows, next };
}
