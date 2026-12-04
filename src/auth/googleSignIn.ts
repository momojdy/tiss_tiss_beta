import type { SupabaseClient } from '@supabase/supabase-js';

type BrowserResult = { type: string; url?: string };
type OpenAuthBrowser = (url: string, redirectTo: string) => Promise<BrowserResult>;

/** Uses the existing Supabase Google provider; no provider secrets belong in the app. */
export async function signInWithGoogle(
  auth: SupabaseClient['auth'],
  openBrowser: OpenAuthBrowser,
  redirectTo: string,
): Promise<boolean> {
  const { data, error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) throw new Error('Google sign in could not start. Please try again.');
  const result = await openBrowser(data.url, redirectTo);
  if (result.type === 'cancel' || result.type === 'dismiss') return false;
  if (result.type !== 'success' || !result.url) throw new Error('Google sign in did not complete. Please try again.');
  const callback = new URL(result.url);
  const expected = new URL(redirectTo);
  if (callback.protocol !== expected.protocol || callback.host !== expected.host || callback.pathname !== expected.pathname) {
    throw new Error('Google returned an unexpected sign-in link. Please try again.');
  }
  const hash = new URLSearchParams(callback.hash.replace(/^#/, ''));
  const value = (name: string) => callback.searchParams.get(name) || hash.get(name);
  if (value('error') || value('error_code')) throw new Error('Google sign in was not authorized. Please try again.');
  const code = value('code');
  const accessToken = value('access_token');
  const refreshToken = value('refresh_token');
  const response = code ? await auth.exchangeCodeForSession(code)
    : accessToken && refreshToken ? await auth.setSession({ access_token: accessToken, refresh_token: refreshToken }) : null;
  if (!response || response.error || !response.data.session) throw new Error('Google sign in could not verify your session. Please try again.');
  return true;
}
