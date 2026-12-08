export interface StateAccessor {
  get: () => unknown;
  set?: (value: unknown) => void;
}

/** Deeply clones plain objects, arrays, Dates, Sets, Maps, and Blobs while skipping DOM nodes and functions. */
export function clonePersistable(
  value: unknown,
  seen: Map<unknown, unknown> = new Map(),
): unknown {
  if (value === null || typeof value !== 'object') {
    return typeof value === 'function' || typeof value === 'symbol' ? undefined : value;
  }
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Date) return new Date(value.getTime());
  if (typeof Blob !== 'undefined' && value instanceof Blob) return value;
  if (typeof Node !== 'undefined' && value instanceof Node) return undefined;

  if (Array.isArray(value)) {
    const arr: unknown[] = [];
    seen.set(value, arr);
    for (let i = 0; i < value.length; i++) {
      const cloned = clonePersistable(value[i], seen);
      arr.push(cloned === undefined ? null : cloned);
    }
    return arr;
  }

  if (value instanceof Set) {
    const set = new Set<unknown>();
    seen.set(value, set);
    value.forEach((item) => {
      const cloned = clonePersistable(item, seen);
      if (cloned !== undefined) set.add(cloned);
    });
    return set;
  }

  if (value instanceof Map) {
    const map = new Map<unknown, unknown>();
    seen.set(value, map);
    value.forEach((v, k) => {
      const clonedVal = clonePersistable(v, seen);
      if (clonedVal !== undefined) map.set(clonePersistable(k, seen), clonedVal);
    });
    return map;
  }

  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return undefined;

  const obj: Record<string, unknown> = {};
  seen.set(value, obj);
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const cloned = clonePersistable(record[key], seen);
    if (cloned !== undefined) obj[key] = cloned;
  }
  return obj;
}

/** Opens (or initializes) the IndexedDB store used by the legacy prototype fallback. */
export function openPersistDb(dbName: string, storeName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => {
        try {
          req.result.createObjectStore(storeName);
        } catch {
          // ignore store already exists
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('blocked'));
    } catch (err) {
      reject(err);
    }
  });
}

/** Captures a structured-cloneable snapshot across an explicit accessor registry (no eval). */
export function snapshotAccessors(
  accessors: Record<string, StateAccessor>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const seen = new Map<unknown, unknown>();
  for (const [key, acc] of Object.entries(accessors)) {
    try {
      out[key] = clonePersistable(acc.get(), seen);
    } catch {
      // skip unreadable entries
    }
  }
  return out;
}

/** Applies a persisted snapshot back onto live mutable stores or scalar setters (no eval). */
export function applySnapshot(
  accessors: Record<string, StateAccessor>,
  snapshot: Record<string, unknown>,
): void {
  for (const [key, acc] of Object.entries(accessors)) {
    if (!(key in snapshot)) continue;
    const nextVal = snapshot[key];
    let currentVal: unknown;
    try {
      currentVal = acc.get();
    } catch {
      continue;
    }

    if (currentVal instanceof Date) {
      if (nextVal instanceof Date) currentVal.setTime(nextVal.getTime());
      continue;
    }
    if (Array.isArray(currentVal) && Array.isArray(nextVal)) {
      currentVal.length = 0;
      nextVal.forEach((item) => currentVal.push(item));
      continue;
    }
    if (
      currentVal &&
      typeof currentVal === 'object' &&
      nextVal &&
      typeof nextVal === 'object' &&
      !Array.isArray(nextVal)
    ) {
      const target = currentVal as Record<string, unknown>;
      Object.keys(target).forEach((k) => delete target[k]);
      Object.assign(target, nextVal);
      continue;
    }
    try {
      acc.set?.(nextVal);
    } catch {
      // ignore read-only scalar bindings
    }
  }
}

/** Writes a state snapshot to IndexedDB. */
export async function savePersistSnapshot(
  dbName: string,
  storeName: string,
  recordKey: string,
  version: number,
  data: Record<string, unknown>,
): Promise<void> {
  const db = await openPersistDb(dbName, storeName);
  try {
    await new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put({ v: version, t: Date.now(), data }, recordKey);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Loads a previously saved state snapshot from IndexedDB if schema version and JOBS match. */
export async function loadPersistSnapshot(
  dbName: string,
  storeName: string,
  recordKey: string,
  version: number,
): Promise<{ timestamp: number; data: Record<string, unknown> } | null> {
  const db = await openPersistDb(dbName, storeName);
  try {
    const rec = await new Promise<{ v?: number; t?: number; data?: Record<string, unknown> } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(recordKey);
        req.onsuccess = () => resolve(req.result as { v?: number; t?: number; data?: Record<string, unknown> } | undefined);
        req.onerror = () => reject(req.error);
      },
    );
    if (rec && rec.v === version && rec.data && Array.isArray(rec.data.JOBS) && rec.data.JOBS.length) {
      return { timestamp: rec.t ?? Date.now(), data: rec.data };
    }
    return null;
  } finally {
    db.close();
  }
}
