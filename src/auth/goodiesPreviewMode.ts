// Opt-in internal test host only. The flag is NOT an authorization mechanism.
// Server verifies the exact enrolled Auth session, existing buyer permission,
// policy and expiry. No user ID, session ID or client metadata is sent.
export const INTERNAL_GOODIES_PREVIEW_MODE = process.env.EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PREVIEW === '1';
export type PreviewHostMode = 'buyer' | 'vendor' | 'courier';
type PreviewMode = 'buyer' | 'business' | 'courier' | 'inactive';
type Reply = { code: string; mode?: string; generation?: string };
type Call = (mode: PreviewMode | null, expected: string | null) => Promise<unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function checked(value: unknown): Reply {
  if (!value || typeof value !== 'object' || Array.isArray(value) || typeof (value as Reply).code !== 'string') throw new Error('Invalid internal preview response.');
  return value as Reply;
}
function generation(reply: Reply): string {
  if (reply.code !== 'OK' || typeof reply.generation !== 'string' || !UUID.test(reply.generation)) throw new Error('Internal preview mode could not be verified.');
  return reply.generation;
}
export async function synchronizePreviewMode(call: Call, hostMode: PreviewHostMode, isCurrent: () => boolean): Promise<'confirmed' | 'not-enrolled' | 'obsolete'> {
  if (!isCurrent()) return 'obsolete';
  const current = checked(await call(null, null));
  if (!isCurrent()) return 'obsolete';
  if (current.code === 'NOT_ENROLLED') return 'not-enrolled';
  const prior = generation(current);
  const target: PreviewMode = hostMode === 'vendor' ? 'business' : hostMode;
  // Even same-mode transitions rotate the generation to invalidate prior
  // contexts. A stale CAS must not be silently retried.
  const next = checked(await call(target, prior));
  if (!isCurrent()) return 'obsolete';
  const fresh = generation(next);
  if (next.mode !== target || fresh === prior) throw new Error('Internal preview mode acknowledgement mismatch.');
  return 'confirmed';
}
// Pin the bearer to the session captured at the start of this transition;
// the RPC itself checks the actual session row and ownership. Do not log
// server responses or tokens. No service-role credentials.
export function createPreviewModeTransport(accessToken: string, url: string, publishableKey: string, request: typeof fetch = fetch): Call {
  if (url.replace(/\/$/, '') !== 'https://ycbirmgppwavorwudlrv.supabase.co' || !accessToken || !publishableKey) throw new Error('Invalid internal preview configuration.');
  return async (mode, expected) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await request(url.replace(/\/$/, '') + '/rest/v1/rpc/wantiss_goodies_preview_mode_v1', {
        method: 'POST',
        headers: { apikey: publishableKey, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ p_mode: mode, p_expected: expected }),
        signal: controller.signal,
        redirect: 'error',
      });
      if (!response.ok) throw new Error('Internal preview mode request failed.');
      return await response.json();
    } finally { clearTimeout(timer); }
  };
}

// Local opt-in acceptance only. The challenge is not a login token and cannot
// enroll or activate a session. Keep it out of committed env files/builds.
export const INTERNAL_GOODIES_PREVIEW_CHALLENGE = process.env.EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PROOF ?? '';
export async function provePreviewSession(challenge: string, accessToken: string, url: string, publishableKey: string, request: typeof fetch = fetch): Promise<void> {
  if (!UUID.test(challenge) || url.replace(/\/$/, '') !== 'https://ycbirmgppwavorwudlrv.supabase.co' || !accessToken || !publishableKey) throw new Error('Invalid internal preview proof configuration.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await request(url.replace(/\/$/, '') + '/rest/v1/rpc/wantiss_goodies_preview_proof_v1', {
      method: 'POST',
      headers: { apikey: publishableKey, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ p_challenge: challenge }),
      signal: controller.signal,
      redirect: 'error',
    });
    if (!response.ok || checked(await response.json()).code !== 'VERIFIED') throw new Error('Internal preview session proof denied.');
  } finally { clearTimeout(timer); }
}
