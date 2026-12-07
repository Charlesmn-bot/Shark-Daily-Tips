import {
  AiConfigSettings,
  DailySharkCard,
  RedFlagEntry,
  ReferenceWebsite,
  SchedulerSettings,
  TeamCatalogPayload,
} from '../types/shark';
import { LedgerMap } from './storage';

const DB_NAME = 'shark_syndicator_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const TEAM_CATALOG_KEY = 'team_catalog_v1';

export interface LocalBackupBundle {
  version: 1;
  exportedAt: string;
  ledger: LedgerMap;
  favoriteTeams: string[];
  favoriteMarkets?: Record<string, string>;
  redFlagBlacklist: RedFlagEntry[];
  referenceWebsites?: ReferenceWebsite[];
  customMatchesToday: string;
  schedulerSettings: SchedulerSettings;
  aiConfig?: AiConfigSettings;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function persistBundleToIndexedDB(
  bundle: LocalBackupBundle
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(bundle, 'primary_state');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Fallback remains in localStorage
  } finally {
    db.close();
  }
}

export async function readBundleFromIndexedDB(): Promise<LocalBackupBundle | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    return await new Promise<LocalBackupBundle | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('primary_state');
      req.onsuccess = () =>
        resolve((req.result as LocalBackupBundle | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function persistTeamCatalogToIndexedDB(
  payload: TeamCatalogPayload
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, TEAM_CATALOG_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage errors
  } finally {
    db.close();
  }
}

export async function readTeamCatalogFromIndexedDB(): Promise<TeamCatalogPayload | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    return await new Promise<TeamCatalogPayload | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(TEAM_CATALOG_KEY);
      req.onsuccess = () => {
        const res = req.result as TeamCatalogPayload | undefined;
        if (res && Array.isArray(res.teams) && res.teams.length > 0) {
          resolve(res);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export function downloadLocalBackupJson(bundle: LocalBackupBundle): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `shark-syndicator-local-backup-${bundle.exportedAt.slice(0, 10)}.json`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isValidBackupBundle(raw: unknown): raw is LocalBackupBundle {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.ledger === 'object' &&
    obj.ledger !== null &&
    Array.isArray(obj.favoriteTeams) &&
    Array.isArray(obj.redFlagBlacklist)
  );
}

export type PendingScanQueue = {
  targetDate: string;
  isAutoRun: boolean;
  queuedAt: string;
} | null;

const QUEUE_KEY = 'shark_syndicator_pending_scan_v1';

export function loadPendingScanQueue(): PendingScanQueue {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingScanQueue;
  } catch {
    return null;
  }
}

export function savePendingScanQueue(queue: PendingScanQueue): void {
  try {
    if (!queue) {
      localStorage.removeItem(QUEUE_KEY);
    } else {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    }
  } catch {
    // Ignore storage errors
  }
}

export function mergeLedgerMaps(
  localStorageMap: Record<string, DailySharkCard>,
  indexedDbMap: Record<string, DailySharkCard>
): Record<string, DailySharkCard> {
  const merged: Record<string, DailySharkCard> = { ...indexedDbMap };
  for (const [dateKey, localCard] of Object.entries(localStorageMap)) {
    const idbCard = merged[dateKey];
    if (!idbCard) {
      merged[dateKey] = localCard;
      continue;
    }
    const localRuns = localCard.runs ?? [];
    const idbRuns = idbCard.runs ?? [];
    if (idbRuns.length > localRuns.length) {
      const combinedRuns = [...idbRuns];
      for (const lr of localRuns) {
        const idx = combinedRuns.findIndex((r) => r.runNumber === lr.runNumber);
        if (idx >= 0) combinedRuns[idx] = lr;
        else combinedRuns.push(lr);
      }
      combinedRuns.sort((a, b) => a.runNumber - b.runNumber);
      merged[dateKey] = {
        ...idbCard,
        ...localCard,
        runs: combinedRuns,
      };
    } else {
      merged[dateKey] = localCard;
    }
  }
  return merged;
}
