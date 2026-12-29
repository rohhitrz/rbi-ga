/**
 * Small localStorage wrapper. Every call is wrapped in try/catch so the app
 * keeps working in private mode, with storage disabled, or when quota is full.
 */
export const PREFIX = 'rbiga2:';

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultBackend(): KV | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    /* access can throw (e.g. blocked cookies) */
  }
  return null;
}

export function createStorage(backend: KV | null = defaultBackend()) {
  const mem = new Map<string, string>();
  const k = (key: string) => PREFIX + key;

  function readRaw(key: string): string | null {
    try {
      if (backend) return backend.getItem(k(key));
    } catch {
      /* fall through to memory */
    }
    return mem.has(k(key)) ? (mem.get(k(key)) as string) : null;
  }

  function writeRaw(key: string, value: string): boolean {
    mem.set(k(key), value);
    try {
      if (backend) {
        backend.setItem(k(key), value);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  return {
    get<T>(key: string, fallback: T): T {
      const raw = readRaw(key);
      if (raw == null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    set<T>(key: string, value: T): boolean {
      try {
        return writeRaw(key, JSON.stringify(value));
      } catch {
        return false;
      }
    },
    remove(key: string): void {
      mem.delete(k(key));
      try {
        backend?.removeItem(k(key));
      } catch {
        /* ignore */
      }
    },
  };
}

export type Storage = ReturnType<typeof createStorage>;
export const storage = createStorage();
