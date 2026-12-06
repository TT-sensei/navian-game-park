// Portable storage adapter (standalone, no external services):
// 1. IndexedDB for progression/records + localStorage for lightweight settings.
// 2. Falls back safely to an in-memory Map if browser storage is blocked.

const DB_NAME = 'navian_game_park_db';
const STORE_NAME = 'park_state';
const SETTINGS_KEY = 'navian_park_settings_v1';

const memoryStore = new Map<string, unknown>();

function openIDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<boolean> {
  const db = await openIDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function storageGet<T>(key: string, defaultValue: T): Promise<T> {
  const fromIdb = await idbGet<T>(key);
  if (fromIdb !== null && fromIdb !== undefined) {
    return fromIdb;
  }

  if (memoryStore.has(key)) {
    return memoryStore.get(key) as T;
  }

  return defaultValue;
}

export async function storageSet<T>(key: string, value: T): Promise<void> {
  memoryStore.set(key, value);
  await idbSet(key, value);
}

export function saveLightSettings(settings: Record<string, unknown>): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore SecurityError in sandboxed frames
  }
}

export function loadLightSettings(): Record<string, unknown> | null {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function registerAutoSave(getter: () => Record<string, unknown>): () => void {
  // Standalone build: saving happens on state changes via SaveManager,
  // so there is no platform auto-save hook to register.
  void getter;
  return () => {};
}
