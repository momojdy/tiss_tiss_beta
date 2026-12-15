export type ProfileActivityKind = 'liked' | 'collected';
export type ProfileActivity = Readonly<Record<ProfileActivityKind, readonly string[]>>;
type Snapshot = ProfileActivity & { status: 'loading' | 'ready' | 'error' };
type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<unknown>;
};

const emptyActivity: ProfileActivity = { liked: [], collected: [] };
const initialSnapshot: Snapshot = { ...emptyActivity, status: 'loading' };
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

/** Local preview selections belong to one account. The source button and profile share a single record. */
export function createProfileActivityStore(storage: Storage) {
  type Account = {
    snapshot: Snapshot;
    hydration?: Promise<void>;
    writes: Promise<unknown>;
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

  function hydrate(owner: string) {
    const account = getAccount(owner);
    if (account.hydration) return account.hydration;
    account.hydration = Promise.resolve().then(() => storage.getItem(keyFor(owner))).then(raw => {
      publish(account, { ...readActivity(raw), status: 'ready' });
    }).catch(() => {
      account.hydration = undefined;
      publish(account, { ...account.snapshot, status: 'error' });
    });
    return account.hydration;
  }

  function toggle(owner: string, kind: ProfileActivityKind, id: string, selected?: boolean) {
    if (!validId(id)) return Promise.resolve(false);
    const account = getAccount(owner);
    const save = async () => {
      await hydrate(owner);
      if (account.snapshot.status !== 'ready') return false;
      const { liked, collected } = account.snapshot;
      const previous = account.snapshot[kind];
      const alreadySelected = previous.includes(id);
      const nextSelected = selected ?? !alreadySelected;
      if (nextSelected === alreadySelected) return true;
      const next: ProfileActivity = { liked, collected, [kind]: nextSelected
        ? [id, ...previous] : previous.filter(item => item !== id) };
      try {
        await storage.setItem(keyFor(owner), JSON.stringify(next));
        publish(account, { ...next, status: 'ready' });
        return true;
      } catch {
        return false;
      }
    };
    const result = account.writes.then(save);
    account.writes = result;
    return result;
  }

  return {
    snapshot: (owner?: string) => (owner && accounts.get(owner)?.snapshot) || initialSnapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    hydrate,
    toggle,
  };
}
