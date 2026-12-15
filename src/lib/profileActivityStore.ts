import type { SignatureChoice } from '../shared/member/work-artwork';
import { defaultWorkReaction, isWorkReaction, type WorkReaction } from '../shared/member/work-reactions';
export type ProfileActivityKind = 'liked' | 'collected';
export type WorkActivityKind = ProfileActivityKind | 'reacted';
export type ProfileActivity = Readonly<Record<ProfileActivityKind, readonly string[]>>;
export type ProfileWork = {
  id: string; user_id: string; caption: string; media_path: string | null;
  private_work: boolean; creator_signature: string | null;
  creator_signature_choice?: SignatureChoice | null;
  creator_signature_color?: string | null;
  edit_version?: string | null; created_at: string;
  image_url?: string;
};
export type WorkSelection = { id: string; kind: WorkActivityKind; reaction?: WorkReaction };

export function selectedWorkReaction(selections: readonly WorkSelection[], id: string): WorkReaction | null {
  const selected = selections.find(item => item.id === id && item.kind === 'reacted');
  return selected ? selected.reaction ?? defaultWorkReaction : null;
}
type WorkState = { works: readonly ProfileWork[]; workSelections: readonly WorkSelection[] };
export type ServerProfileActivity = ProfileActivity & WorkState;
type Snapshot = ServerProfileActivity & { status: 'loading' | 'ready' | 'error'; backend: 'local' | 'server' | null };
type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<unknown>;
};
export type ProfileActivityBackend = {
  read: (owner: string, previous: ProfileActivity) => Promise<ServerProfileActivity | null>;
  set: (owner: string, source: 'following' | 'arts_lits' | 'work', id: string, kind: WorkActivityKind, selected: boolean) => Promise<void>;
  setWorkReaction: (owner: string, id: string, reaction: WorkReaction | null) => Promise<void>;
};

const emptyActivity: ProfileActivity = { liked: [], collected: [] };
const emptyWorks: WorkState = { works: [], workSelections: [] };
const initialSnapshot: Snapshot = { ...emptyActivity, ...emptyWorks, status: 'loading', backend: null };
const keyFor = (owner: string) => '@wantiss/profile-activity/v1/' + owner;
const validId = (id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= 240;
const ids = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter(validId))] : [];

function readActivity(raw: string | null): ProfileActivity {
  if (!raw) return emptyActivity;
  try {
    const saved = JSON.parse(raw);
    return { liked: ids(saved?.liked), collected: ids(saved?.collected) };
  } catch {
    return emptyActivity;
  }
}

function updateIds(previous: readonly string[], id: string, selected: boolean) {
  if (!selected) return previous.filter(item => item !== id);
  return previous.includes(id) ? previous : [id, ...previous];
}

export function createProfileActivityStore(storage: Storage, backend?: ProfileActivityBackend) {
  type Account = {
    snapshot: Snapshot; legacy?: ProfileActivity; hydration?: Promise<void>; writes: Promise<unknown>;
  };
  const accounts = new Map<string, Account>();
  const listeners = new Set<() => void>();

  function getAccount(owner: string) {
    const existing = accounts.get(owner);
    if (existing) return existing;
    const account: Account = { snapshot: initialSnapshot, writes: Promise.resolve() };
    accounts.set(owner, account);
    return account;
  }

  function publish(account: Account, snapshot: Snapshot) {
    account.snapshot = snapshot;
    listeners.forEach(listener => listener());
  }

  async function load(owner: string, account: Account) {
    try {
      if (!account.legacy) {
        try { account.legacy = readActivity(await storage.getItem(keyFor(owner))); }
        catch (error) { if (!backend) throw error; }
      }
      const remote = backend ? await backend.read(owner, account.legacy ?? emptyActivity) : null;
      if (remote) {
        if (account.legacy) account.legacy = emptyActivity;
        publish(account, { ...remote, status: 'ready', backend: 'server' });
      } else if (account.snapshot.backend === 'server' || !account.legacy) {
        publish(account, { ...account.snapshot, status: 'error' });
      } else {
        publish(account, { ...account.legacy, ...emptyWorks, status: 'ready', backend: 'local' });
      }
    } catch {
      publish(account, { ...account.snapshot, status: 'error' });
    }
  }

  function queue<T>(account: Account, run: () => Promise<T>): Promise<T> {
    const result = account.writes.then(run, run);
    account.writes = result;
    return result;
  }

  function hydrate(owner: string, refresh = false) {
    const account = getAccount(owner);
    if (account.hydration) return account.hydration;
    if (!refresh && account.snapshot.status === 'ready') return Promise.resolve();
    account.hydration = queue(account, () => load(owner, account)).finally(() => { account.hydration = undefined; });
    return account.hydration;
  }

  function toggle(owner: string, kind: ProfileActivityKind, id: string, selected?: boolean) {
    if (!validId(id)) return Promise.resolve(false);
    const account = getAccount(owner);
    return queue(account, async () => {
      if (account.snapshot.status !== 'ready') await load(owner, account);
      if (account.snapshot.status !== 'ready') return false;
      const previous = account.snapshot[kind].includes(id);
      const next = selected ?? !previous;
      if (next === previous) return true;
      const activity: ProfileActivity = {
        liked: account.snapshot.liked, collected: account.snapshot.collected,
        [kind]: updateIds(account.snapshot[kind], id, next),
      };
      try {
        if (account.snapshot.backend === 'server' && backend) {
          await backend.set(owner, kind === 'liked' ? 'following' : 'arts_lits', id, kind, next);
        } else {
          await storage.setItem(keyFor(owner), JSON.stringify(activity));
          account.legacy = activity;
        }
        publish(account, { ...account.snapshot, ...activity, status: 'ready' });
        return true;
      } catch {
        return false;
      }
    });
  }

  function toggleWork(owner: string, kind: WorkActivityKind, id: string, selected?: boolean) {
    const account = getAccount(owner);
    return queue(account, async () => {
      if (account.snapshot.status !== 'ready') await load(owner, account);
      if (!backend || account.snapshot.backend !== 'server' || account.snapshot.status !== 'ready') return false;
      const previous = account.snapshot.workSelections.some(item => item.id === id && item.kind === kind);
      const next = selected ?? !previous;
      if (next === previous) return true;
      try {
        await backend.set(owner, 'work', id, kind, next);
        await load(owner, account);
        return true;
      } catch {
        return false;
      }
    });
  }

  function reactToWork(owner: string, id: string, reaction: WorkReaction | null) {
    if (!validId(id) || (reaction !== null && !isWorkReaction(reaction))) return Promise.resolve(false);
    const account = getAccount(owner);
    return queue(account, async () => {
      if (account.snapshot.status !== 'ready') await load(owner, account);
      if (!backend || account.snapshot.backend !== 'server' || account.snapshot.status !== 'ready') return false;
      if (selectedWorkReaction(account.snapshot.workSelections, id) === reaction) return true;
      try {
        await backend.setWorkReaction(owner, id, reaction);
        const rest = account.snapshot.workSelections.filter(item => item.id !== id || item.kind !== 'reacted');
        const workSelections: WorkSelection[] = reaction ? [{ id, kind: 'reacted', reaction }, ...rest] : rest;
        publish(account, { ...account.snapshot, workSelections });
        // Refresh the Works list so the Reacted tab includes newly reacted-to Works.
        await load(owner, account);
        return true;
      } catch {
        return false;
      }
    });
  }

  return {
    snapshot: (owner?: string) => (owner && accounts.get(owner)?.snapshot) || initialSnapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    hydrate, toggle, toggleWork, reactToWork,
  };
}
