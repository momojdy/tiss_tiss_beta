import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export function memberProfileLink(token: string) {
  return `wantiss://qr?token=${encodeURIComponent(token)}`;
}

export async function getBuyerProfileQr(expectedOwner?: string, refresh = false) {
  const { data, error } = await supabase.auth.getUser();
  const owner = data.user?.id;
  if (error || !owner || (expectedOwner && owner !== expectedOwner)) throw new Error('Your profile is unavailable.');

  const key = '@wantiss/buyer-profile-qr/' + owner;
  if (!refresh) {
    const token = await AsyncStorage.getItem(key).catch(() => null);
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      const { data: resolved, error: resolveError } = await supabase.rpc('resolve_qr_identity', { p_token: token });
      if (resolveError) throw resolveError;
      if (resolved?.valid && resolved.is_self && resolved.qr_type === 'buyer_identity') {
        return { token };
      }
    }
  }

  const { data: issued, error: issueError } = await supabase.rpc('issue_qr_identity', {
    p_qr_type: 'buyer_identity', p_business_id: null,
  });
  if (issueError || !issued?.token) throw issueError ?? new Error('Could not create a profile link.');
  await AsyncStorage.setItem(key, issued.token).catch(() => undefined);
  return { token: issued.token as string };
}

export async function prepareMemberProfileLink(owner: string) {
  const { data, error } = await supabase.from('user_profile_visibility')
    .select('discover_qr').eq('user_id', owner).maybeSingle();
  if (error) throw error;
  if (data?.discover_qr === false) return null;
  const { token } = await getBuyerProfileQr(owner);
  return memberProfileLink(token);
}
