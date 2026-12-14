import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import type { Identity } from './profilePreviewModel';

const PROFILE_COLUMNS = {
  nickname: 'profile_nickname',
  bio: 'profile_bio',
  gender: 'profile_gender',
  signature: 'profile_signature',
  birthday: 'profile_birth_date',
} as const;

export type MemberAccount = {
  name: string | null;
  wantissNumber: string | null;
  avatarUrl: string | null;
  identity: Identity | null;
  following: number | null;
  followers: number | null;
  friends: number | null;
  unavailable: boolean;
};

export function useMemberAccount(userId?: string) {
  const [result, setResult] = useState<{ userId: string; account: MemberAccount }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load(owner: string) {
      try {
        const { data: auth, error } = await supabase.auth.getUser();
        if (signal.aborted) return;
        if (error || auth.user?.id !== owner) throw new Error('Member session unavailable');

        const [profile, following, followers, friends] = await Promise.all([
          supabase.from('profiles').select('full_name,wantiss_number,avatar_url,profile_nickname,profile_bio,profile_gender,profile_signature,profile_birth_date')
            .eq('id', owner).abortSignal(signal).maybeSingle(),
          supabase.from('wantiss_follows').select('followed_id', { count: 'exact', head: true })
            .eq('follower_id', owner).abortSignal(signal),
          supabase.from('wantiss_follows').select('follower_id', { count: 'exact', head: true })
            .eq('followed_id', owner).abortSignal(signal),
          supabase.from('user_friendships').select('id', { count: 'exact', head: true })
            .eq('status', 'accepted')
            .or(`requester_id.eq.${owner},recipient_id.eq.${owner}`).abortSignal(signal),
        ]);
        if (signal.aborted) return;

        setResult({ userId: owner, account: {
          name: profile.data?.full_name?.trim() || null,
          wantissNumber: profile.data?.wantiss_number?.trim() || null,
          avatarUrl: profile.data?.avatar_url?.trim() || null,
          identity: profile.data ? {
            nickname: profile.data.profile_nickname ?? '',
            bio: profile.data.profile_bio ?? '',
            gender: profile.data.profile_gender ?? '',
            signature: profile.data.profile_signature ?? '',
            birthday: profile.data.profile_birth_date ?? '',
          } : null,
          following: following.error ? null : following.count,
          followers: followers.error ? null : followers.count,
          friends: friends.error ? null : friends.count,
          unavailable: !profile.data || !!(following.error || followers.error || friends.error),
        }});
      } catch {
        if (!signal.aborted) setResult({ userId: owner, account: {
          name: null, wantissNumber: null, avatarUrl: null, identity: null, following: null,
          followers: null, friends: null, unavailable: true,
        }});
      }
    }

    void load(userId);
    return () => controller.abort();
  }, [userId, attempt]);

  return {
    account: result?.userId === userId ? result?.account : undefined,
    retry: () => setAttempt(value => value + 1),
    saveIdentityField: async (field: keyof Identity, value: string) => {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (!userId || authError || auth.user?.id !== userId) {
        throw new Error('Your profile session expired. Sign in again to save changes.');
      }
      const column = PROFILE_COLUMNS[field];
      const storedValue = value || null;
      const { data, error } = await supabase.from('profiles')
        .update({ [column]: storedValue }).eq('id', userId).select(column).maybeSingle()
        .overrideTypes<Partial<Record<typeof column, string | null>>, { merge: false }>();
      if (error || !data || data[column] !== storedValue) {
        throw new Error('Your change could not be saved. Please try again.');
      }
      setResult(previous => previous?.userId === userId && previous.account.identity
        ? { ...previous, account: { ...previous.account, identity: { ...previous.account.identity, [field]: value } } }
        : previous);
      setAttempt(attempt => attempt + 1);
    },
    updatePhoto: (avatarUrl: string | null) => {
      setResult(previous => previous && previous.userId === userId
        ? { ...previous, account: { ...previous.account, avatarUrl } }
        : previous);
      setAttempt(value => value + 1);
    },
  };
}
