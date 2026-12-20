import { decode } from 'base64-arraybuffer';
import type { Session } from '@supabase/supabase-js';

type Mode = 'buyer' | 'business';
type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

const key = 'wantiss.completed-login.v1';

// This identifier survives token rotation. It only selects a preference.
// The server still verifies the user and account access on every launch.
export function sessionId(session: Session | null): string | null {
  if (!session) return null;
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = decode(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='));
    const { session_id } = JSON.parse(new TextDecoder().decode(bytes));
    return typeof session_id === 'string' && /^[a-f0-9-]{36}$/i.test(session_id) ? session_id : null;
  } catch { return null; }
}

export function rememberLogin(storage: Storage, id: string, mode: Mode) {
  return storage.setItem(key, JSON.stringify({ id, mode }));
}

export function forgetLogin(storage: Storage) {
  return storage.removeItem(key);
}

export async function rememberedMode(storage: Storage, session: Session): Promise<Mode | null> {
  const id = sessionId(session);
  if (!id) return null;
  const saved = JSON.parse(await storage.getItem(key) ?? 'null');
  return saved?.id === id && (saved.mode === 'buyer' || saved.mode === 'business') ? saved.mode : null;
}
