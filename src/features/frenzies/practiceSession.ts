// One session per mounted match. Only a server read may recover a write whose
// response was lost. Repeating the write could charge or play twice.
export type Problem = 'connection' | 'unavailable';
export type PracticeRequest<S, C, V> = (cmd: C, previous: S | undefined, value: V | undefined, signal: AbortSignal) => Promise<S>;

export function serverEnd(start: number, received: number, game: {
  seconds?: number; deadline?: string; server?: string;
}) {
  const remaining = game.seconds !== undefined
    ? game.seconds * 1000
    : Date.parse(game.deadline ?? '') - Date.parse(game.server ?? '');
  return Number.isFinite(remaining) ? (start + received) / 2 + remaining : received;
}

export function createSession<S, C extends string, V>(
  request: PracticeRequest<S, C, V>,
  sync: C,
  handlers: {
    accept: (state: S, start: number, received: number) => void;
    lock: (busy: boolean) => void;
    fail: (problem: Problem) => void;
  },
  timeout = 9000,
) {
  let snapshot: S | undefined;
  let foreground = false;
  let stale = true;
  let closed = false;
  let refreshAfterWrite = false;
  let pending: { controller: AbortController; reading: boolean } | undefined;

  async function send(cmd: C, value?: V): Promise<S | undefined> {
    const reading = cmd === sync;
    if (closed || !foreground || (stale && !reading)) return;
    if (pending) {
      if (reading || !pending.reading) return;
      pending.controller.abort();
    }
    const controller = new AbortController();
    pending = { controller, reading };
    if (!reading) handlers.lock(true);
    const start = performance.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancelled = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error('Cancelled')));
      timer = setTimeout(() => controller.abort(), timeout);
    });
    try {
      const next = await Promise.race([request(cmd, snapshot, value, controller.signal), cancelled]);
      if (pending?.controller !== controller || controller.signal.aborted) return;
      snapshot = next;
      stale = !foreground || refreshAfterWrite;
      handlers.accept(next, start, performance.now());
      return next;
    } catch (error) {
      if (pending?.controller !== controller) return;
      stale = true;
      const code = (error as { code?: string } | null)?.code;
      handlers.fail(code === 'PFR01' || code === 'PGRST202' || code === '42883' ? 'unavailable' : 'connection');
    } finally {
      clearTimeout(timer);
      if (pending?.controller === controller) {
        pending = undefined;
        if (refreshAfterWrite && foreground) {
          refreshAfterWrite = false;
          void send(sync);
        } else {
          handlers.lock(false);
        }
      }
    }
  }

  function cancel() {
    const old = pending;
    pending = undefined;
    old?.controller.abort();
  }
  return {
    send,
    foreground(active: boolean) {
      if (closed || active === foreground) return;
      foreground = active;
      stale = true;
      if (!active) {
        refreshAfterWrite = false;
        if (pending?.reading) cancel();
      }
      if (active) {
        handlers.lock(true);
        // A write may already have reached the server. Never replay it.
        if (pending) refreshAfterWrite = true;
        else void send(sync);
      }
    },
    close() {
      closed = true;
      cancel();
    },
  };
}
