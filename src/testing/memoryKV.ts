import type { KV } from '../shared/platform/kv';

export interface MemoryKV extends KV {
  data: Map<string, string>;
  /** When true, `set` returns false (simulates a full / blocked store). */
  failWrites: boolean;
}

export function memoryKV(seed: Record<string, string> = {}): MemoryKV {
  const data = new Map(Object.entries(seed));
  const kv: MemoryKV = {
    data,
    failWrites: false,
    get: (k) => data.get(k) ?? null,
    set: (k, v) => {
      if (kv.failWrites) return false;
      data.set(k, v);
      return true;
    },
    remove: (k) => {
      data.delete(k);
    },
  };
  return kv;
}

/**
 * A KV whose every call throws — for "history must never break the app" tests.
 * Pass `base` for a read-only store instead: `get` reads `base` and `set` returns false (full disk).
 */
export function throwingKV(): KV;
export function throwingKV(base: KV): KV;
export function throwingKV(base?: KV): KV {
  if (base) {
    return { get: (k) => base.get(k), set: () => false, remove: (k) => base.remove(k) };
  }
  const boom = (): never => {
    throw new Error('storage exploded');
  };
  return { get: boom, set: boom, remove: boom };
}
