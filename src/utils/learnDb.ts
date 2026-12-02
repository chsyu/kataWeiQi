import { getIndexedDB } from './storage';
import type {
  LearnPeriodDays,
  PeriodSummaryCache,
  StrengthSnapshot,
  StudySession,
} from './learnTypes';

const DB_NAME = 'web-katrain-learn';
const DB_VERSION = 1;
const SESSIONS_STORE = 'study_sessions';
const SNAPSHOTS_STORE = 'strength_snapshots';
const SUMMARIES_STORE = 'period_summaries';

type LearnStores = {
  [SESSIONS_STORE]: StudySession;
  [SNAPSHOTS_STORE]: StrengthSnapshot;
  [SUMMARIES_STORE]: PeriodSummaryCache;
};

let dbPromise: Promise<IDBDatabase | null> | null = null;
let memorySessions: StudySession[] = [];
let memorySnapshots: StrengthSnapshot[] = [];
let memorySummaries: PeriodSummaryCache[] = [];

const openDb = (): Promise<IDBDatabase | null> => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    const factory = getIndexedDB();
    if (!factory) {
      resolve(null);
      return;
    }
    try {
      const request = factory.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
          const sessions = db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' });
          sessions.createIndex('playedAt', 'playedAt', { unique: false });
          sessions.createIndex('gameId', 'gameId', { unique: false });
          sessions.createIndex('libraryFileId', 'libraryFileId', { unique: false });
        }
        if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
          const snapshots = db.createObjectStore(SNAPSHOTS_STORE, { keyPath: 'id' });
          snapshots.createIndex('at', 'at', { unique: false });
        }
        if (!db.objectStoreNames.contains(SUMMARIES_STORE)) {
          db.createObjectStore(SUMMARIES_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
};

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

async function withStore<K extends keyof LearnStores>(
  storeName: K,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<void> | void,
): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    await run(store);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    });
    return true;
  } catch {
    return false;
  }
}

export function createLearnId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function putStudySession(session: StudySession): Promise<void> {
  memorySessions = [session, ...memorySessions.filter((item) => item.id !== session.id)]
    .sort((a, b) => b.playedAt - a.playedAt)
    .slice(0, 500);
  await withStore(SESSIONS_STORE, 'readwrite', async (store) => {
    await idbRequest(store.put(session));
  });
}

export async function listStudySessions(limit = 200): Promise<StudySession[]> {
  const db = await openDb();
  if (!db) {
    return memorySessions.slice(0, limit);
  }
  try {
    const tx = db.transaction(SESSIONS_STORE, 'readonly');
    const store = tx.objectStore(SESSIONS_STORE);
    const index = store.index('playedAt');
    const rows = await idbRequest(index.getAll(undefined, limit));
    const sorted = (rows as StudySession[]).slice().sort((a, b) => b.playedAt - a.playedAt);
    memorySessions = sorted;
    return sorted.slice(0, limit);
  } catch {
    return memorySessions.slice(0, limit);
  }
}

export async function putStrengthSnapshot(snapshot: StrengthSnapshot): Promise<void> {
  memorySnapshots = [snapshot, ...memorySnapshots.filter((item) => item.id !== snapshot.id)]
    .sort((a, b) => a.at - b.at)
    .slice(-500);
  await withStore(SNAPSHOTS_STORE, 'readwrite', async (store) => {
    await idbRequest(store.put(snapshot));
  });
}

export async function listStrengthSnapshots(limit = 200): Promise<StrengthSnapshot[]> {
  const db = await openDb();
  if (!db) {
    return memorySnapshots.slice(-limit);
  }
  try {
    const tx = db.transaction(SNAPSHOTS_STORE, 'readonly');
    const store = tx.objectStore(SNAPSHOTS_STORE);
    const index = store.index('at');
    const rows = await idbRequest(index.getAll());
    const sorted = (rows as StrengthSnapshot[]).slice().sort((a, b) => a.at - b.at);
    memorySnapshots = sorted;
    return sorted.slice(-limit);
  } catch {
    return memorySnapshots.slice(-limit);
  }
}

export async function putPeriodSummary(cache: PeriodSummaryCache): Promise<void> {
  memorySummaries = [cache, ...memorySummaries.filter((item) => item.id !== cache.id)];
  await withStore(SUMMARIES_STORE, 'readwrite', async (store) => {
    await idbRequest(store.put(cache));
  });
}

export async function getPeriodSummary(period: LearnPeriodDays): Promise<PeriodSummaryCache | null> {
  const id = `period_${period}`;
  const cached = memorySummaries.find((item) => item.id === id);
  const db = await openDb();
  if (!db) return cached ?? null;
  try {
    const tx = db.transaction(SUMMARIES_STORE, 'readonly');
    const store = tx.objectStore(SUMMARIES_STORE);
    const row = await idbRequest(store.get(id));
    if (row) {
      const typed = row as PeriodSummaryCache;
      memorySummaries = [typed, ...memorySummaries.filter((item) => item.id !== typed.id)];
      return typed;
    }
    return cached ?? null;
  } catch {
    return cached ?? null;
  }
}

/** 測試／重置用。 */
export async function clearLearnDbForTests(): Promise<void> {
  memorySessions = [];
  memorySnapshots = [];
  memorySummaries = [];
  const factory = getIndexedDB();
  if (!factory) return;
  await new Promise<void>((resolve) => {
    const request = factory.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
  dbPromise = null;
}
