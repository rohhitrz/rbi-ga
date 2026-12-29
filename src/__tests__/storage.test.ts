import { describe, expect, it } from 'vitest';
import { createStorage, PREFIX, type KV } from '../lib/storage';

function memoryKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => (data.has(k) ? (data.get(k) as string) : null),
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('storage wrapper', () => {
  it('round-trips JSON values under the rbiga2: prefix', () => {
    const kv = memoryKV();
    const s = createStorage(kv);
    s.set('answers', { a: { c: 1, r: true } });
    expect(kv.data.has(`${PREFIX}answers`)).toBe(true);
    expect(PREFIX).toBe('rbiga2:');
    expect(s.get('answers', {})).toEqual({ a: { c: 1, r: true } });
  });

  it('returns the fallback for missing or corrupt values', () => {
    const kv = memoryKV();
    const s = createStorage(kv);
    expect(s.get('nope', 42)).toBe(42);
    kv.data.set(`${PREFIX}bad`, '{not json');
    expect(s.get('bad', ['x'])).toEqual(['x']);
  });

  it('never throws when the backend throws, and keeps values in memory', () => {
    const throwing: KV = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('nope');
      },
    };
    const s = createStorage(throwing);
    expect(() => s.set('theme', 'dark')).not.toThrow();
    expect(s.set('theme', 'dark')).toBe(false);
    expect(s.get('theme', 'system')).toBe('dark');
    expect(() => s.remove('theme')).not.toThrow();
    expect(s.get('theme', 'system')).toBe('system');
  });

  it('works with no backend at all', () => {
    const s = createStorage(null);
    s.set('marked', ['q1']);
    expect(s.get('marked', [])).toEqual(['q1']);
  });
});
