export type Clock = () => number;

export function createTtlCache<T>(ttlMs: number, now: Clock = Date.now) {
  let entry: { value: T; expiresAt: number } | null = null;
  let inflight: Promise<T> | null = null;

  return {
    async get(loader: () => Promise<T> | T): Promise<T> {
      if (entry && entry.expiresAt > now()) {
        return entry.value;
      }
      if (inflight) {
        return inflight;
      }
      inflight = Promise.resolve()
        .then(loader)
        .then((value) => {
          entry = { value, expiresAt: now() + ttlMs };
          inflight = null;
          return value;
        })
        .catch((error: unknown) => {
          inflight = null;
          throw error;
        });
      return inflight;
    },
    clear() {
      entry = null;
      inflight = null;
    },
  };
}
