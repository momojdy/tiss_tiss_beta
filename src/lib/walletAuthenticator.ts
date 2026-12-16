import { supabase } from './supabase';

const FACTOR_NAME = 'Wantiss Wallet';

export type WalletAuthenticator = {
  factorId: string;
  userId: string;
  setup?: { uri: string; secret: string };
};

export async function prepareWalletAuthenticator(): Promise<WalletAuthenticator> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('Sign in again to manage your Wallet.');

  const { data: factors, error: factorError } = await supabase.auth.mfa.listFactors();
  if (factorError || !factors) throw new Error('Could not load Wallet security.');
  const verified = factors.totp.find(factor => factor.friendly_name === FACTOR_NAME) ?? factors.totp[0];
  if (verified) return { factorId: verified.id, userId: user.id };

  const unfinished = factors.all.find(factor =>
    factor.factor_type === 'totp' && factor.friendly_name === FACTOR_NAME && factor.status === 'unverified');
  if (unfinished) {
    const { error: cleanupError } = await supabase.auth.mfa.unenroll({ factorId: unfinished.id });
    if (cleanupError) throw new Error('Could not restart authenticator setup. Try again.');
  }
  const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: FACTOR_NAME, issuer: 'Wantiss' });
  if (enrollError || !data?.totp) throw new Error('Authenticator setup is unavailable. Try again.');
  return { factorId: data.id, userId: user.id, setup: { uri: data.totp.uri, secret: data.totp.secret } };
}

export async function verifyWalletAuthenticator(authenticator: WalletAuthenticator, code: string) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || user?.id !== authenticator.userId) throw new Error('Your Wantiss session changed.');
  const result = await supabase.auth.mfa.challengeAndVerify({ factorId: authenticator.factorId, code });
  if (result.error) throw new Error('The authenticator code could not be verified. Try the current code.');
}
