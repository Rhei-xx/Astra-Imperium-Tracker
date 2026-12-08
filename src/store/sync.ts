import { create } from 'zustand';
import type { GameState } from '../rules/types';
import { mergeData } from './merge';
import { getAppData, useStore, type AppData } from './store';

/**
 * Sync through a secret GitHub Gist. The token stays on this device (localStorage); the Gist holds one
 * JSON file with the shared data. Each save bumps a revision number so devices can tell whose copy is newer.
 */

const FILE = 'astra-imperium-tracker.json';
const DESCRIPTION = 'Astra Imperium Tracker — synced game data';
const META_KEY = 'astra-tracker-sync-v1';
const API = 'https://api.github.com';

interface SyncDoc extends AppData {
  schema: 1;
  rev: number;
  savedAt: number;
  device: string;
}

interface Meta {
  token?: string;
  login?: string;
  gistId?: string;
  lastRev: number;
  baseActive: { id: string; updatedAt: number } | null;
  syncedCounter: number;
  lastSyncAt?: number;
  remoteDevice?: string;
  auto: boolean;
}

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'conflict' | 'offline';

export interface Conflict {
  local: GameState | null;
  remote: GameState | null;
  remoteDevice: string;
  merged: AppData;
  remoteRev: number;
}

interface SyncState {
  status: SyncStatus;
  message: string;
  meta: Meta;
  conflict: Conflict | null;
}

function loadMeta(): Meta {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) return { auto: true, lastRev: 0, baseActive: null, syncedCounter: -1, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { lastRev: 0, baseActive: null, syncedCounter: -1, auto: true };
}

export const useSync = create<SyncState>(() => {
  const meta = loadMeta();
  return { status: meta.token ? 'idle' : 'off', message: '', meta, conflict: null };
});

function setMeta(patch: Partial<Meta>) {
  const meta = { ...useSync.getState().meta, ...patch };
  localStorage.setItem(META_KEY, JSON.stringify(meta));
  useSync.setState({ meta });
}

function setStatus(status: SyncStatus, message = '') {
  useSync.setState({ status, message });
}

export function deviceLabel(): string {
  const ua = navigator.userAgent;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows PC';
  if (/Linux/.test(ua)) return 'Linux computer';
  return 'another device';
}

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function api<T>(path: string, init: RequestInit = {}, token = useSync.getState().meta.token): Promise<T> {
  const res = await fetch(API + path, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!res.ok) {
    let msg = `GitHub returned ${res.status}`;
    if (res.status === 401) msg = 'GitHub rejected the token (expired or mistyped?).';
    if (res.status === 403) msg = 'The token lacks Gist access, or GitHub is rate-limiting. Check the token has the Gists (read & write) permission.';
    if (res.status === 404) msg = 'Sync Gist not found. It may have been deleted. Reconnect to create a new one.';
    throw new HttpError(res.status, msg);
  }
  return (await res.json()) as T;
}

interface GistFile {
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}
interface Gist {
  id: string;
  description: string;
  files: Record<string, GistFile>;
}

async function readDoc(gistId: string): Promise<SyncDoc | null> {
  const gist = await api<Gist>(`/gists/${gistId}`);
  const f = gist.files[FILE];
  if (!f) return null;
  let content = f.content ?? '';
  if (f.truncated && f.raw_url) content = await (await fetch(f.raw_url, { cache: 'no-store' })).text();
  if (!content.trim()) return null;
  const doc = JSON.parse(content) as SyncDoc;
  return doc;
}

function makeDoc(data: AppData, rev: number): SyncDoc {
  return { schema: 1, rev, savedAt: Date.now(), device: deviceLabel(), ...data };
}

async function writeDoc(gistId: string, doc: SyncDoc) {
  await api(`/gists/${gistId}`, {
    method: 'PATCH',
    body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(doc, null, 1) } } }),
  });
}

async function findGist(): Promise<string | null> {
  for (let page = 1; page <= 10; page++) {
    const gists = await api<Gist[]>(`/gists?per_page=100&page=${page}`);
    const hit = gists.find((g) => FILE in g.files);
    if (hit) return hit.id;
    if (gists.length < 100) break;
  }
  return null;
}

async function createGist(doc: SyncDoc): Promise<string> {
  const gist = await api<Gist>('/gists', {
    method: 'POST',
    body: JSON.stringify({ description: DESCRIPTION, public: false, files: { [FILE]: { content: JSON.stringify(doc, null, 1) } } }),
  });
  return gist.id;
}

// ------------------------------------------------------------------ public API

let running: Promise<void> | null = null;
let again = false;

export async function connect(token: string): Promise<void> {
  setStatus('syncing', 'Checking token…');
  try {
    const user = await api<{ login: string }>('/user', {}, token);
    setMeta({ token, login: user.login });
    setStatus('syncing', 'Looking for your sync Gist…');
    const existing = await findGist();
    if (existing) {
      setMeta({ gistId: existing, lastRev: 0, baseActive: null, syncedCounter: -1 });
    } else {
      const data = getAppData();
      const id = await createGist(makeDoc(data, 1));
      setMeta({
        gistId: id,
        lastRev: 1,
        baseActive: data.activeGame ? { id: data.activeGame.id, updatedAt: data.activeGame.updatedAt } : null,
        syncedCounter: useStore.getState().changeCounter,
        lastSyncAt: Date.now(),
      });
    }
    setStatus('idle');
    await syncNow();
  } catch (e) {
    setStatus('error', e instanceof Error ? e.message : String(e));
    throw e;
  }
}

export function disconnect(forget = true) {
  if (forget) localStorage.removeItem(META_KEY);
  useSync.setState({ meta: { lastRev: 0, baseActive: null, syncedCounter: -1, auto: true }, status: 'off', message: '', conflict: null });
}

export function setAuto(auto: boolean) {
  setMeta({ auto });
}

export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce(): Promise<void> {
  const { meta, conflict } = useSync.getState();
  if (!meta.token || !meta.gistId || conflict) return;
  if (!navigator.onLine) {
    setStatus('offline', 'Offline. Changes are saved on this device and will sync later.');
    return;
  }
  setStatus('syncing');
  try {
    const remote = await readDoc(meta.gistId);
    const counter = useStore.getState().changeCounter;
    const dirty = counter !== meta.syncedCounter;
    const local = getAppData();

    if (!remote) {
      await push(local, meta.lastRev + 1, counter);
      return;
    }
    if (remote.rev === meta.lastRev) {
      if (dirty) await push(local, remote.rev + 1, counter);
      else setStatus('idle');
      setMeta({ lastSyncAt: Date.now(), remoteDevice: remote.device });
      return;
    }
    // Remote has moved on.
    if (!dirty) {
      adopt(remote);
      return;
    }
    const merged = mergeData(local, remote, meta.baseActive);
    if (merged.conflict) {
      useSync.setState({
        conflict: { local: local.activeGame, remote: remote.activeGame, remoteDevice: remote.device, merged: merged.data, remoteRev: remote.rev },
      });
      setStatus('conflict', 'The game in progress changed on two devices. Choose which one to keep.');
      return;
    }
    useStore.getState().replaceData(merged.data, { silent: true });
    await push(merged.data, remote.rev + 1, useStore.getState().changeCounter);
  } catch (e) {
    if (e instanceof TypeError) setStatus('offline', 'Could not reach GitHub. Will retry.');
    else setStatus('error', e instanceof Error ? e.message : String(e));
  }
}

function adopt(remote: SyncDoc) {
  const data: AppData = { activeGame: remote.activeGame, campaigns: remote.campaigns ?? [], history: remote.history ?? [], tombstones: remote.tombstones ?? [] };
  useStore.getState().replaceData(data, { silent: true });
  setMeta({
    lastRev: remote.rev,
    baseActive: data.activeGame ? { id: data.activeGame.id, updatedAt: data.activeGame.updatedAt } : null,
    syncedCounter: useStore.getState().changeCounter,
    lastSyncAt: Date.now(),
    remoteDevice: remote.device,
  });
  setStatus('idle');
}

async function push(data: AppData, rev: number, counter: number) {
  const { meta } = useSync.getState();
  await writeDoc(meta.gistId!, makeDoc(data, rev));
  setMeta({
    lastRev: rev,
    baseActive: data.activeGame ? { id: data.activeGame.id, updatedAt: data.activeGame.updatedAt } : null,
    syncedCounter: counter,
    lastSyncAt: Date.now(),
    remoteDevice: deviceLabel(),
  });
  setStatus('idle');
}

export async function resolveConflict(keep: 'local' | 'remote') {
  const c = useSync.getState().conflict;
  if (!c) return;
  const data: AppData = { ...c.merged, activeGame: keep === 'local' ? c.local : c.remote };
  useStore.getState().replaceData(data, { silent: keep === 'remote' });
  useSync.setState({ conflict: null });
  setMeta({ lastRev: c.remoteRev, baseActive: c.remote ? { id: c.remote.id, updatedAt: c.remote.updatedAt } : null, syncedCounter: -1 });
  await syncNow();
}

export async function forcePush() {
  const { meta } = useSync.getState();
  if (!meta.gistId) return;
  setStatus('syncing');
  try {
    const remote = await readDoc(meta.gistId).catch(() => null);
    await push(getAppData(), Math.max(meta.lastRev, remote?.rev ?? 0) + 1, useStore.getState().changeCounter);
    useSync.setState({ conflict: null });
  } catch (e) {
    setStatus('error', e instanceof Error ? e.message : String(e));
  }
}

export async function forcePull() {
  const { meta } = useSync.getState();
  if (!meta.gistId) return;
  setStatus('syncing');
  try {
    const remote = await readDoc(meta.gistId);
    if (remote) adopt(remote);
    useSync.setState({ conflict: null });
    setStatus('idle');
  } catch (e) {
    setStatus('error', e instanceof Error ? e.message : String(e));
  }
}

/** Wires automatic sync: on start, after changes (debounced), when the app regains focus or the network. */
export function startAutoSync() {
  let timer: number | undefined;
  let lastCounter = useStore.getState().changeCounter;
  const schedule = (ms: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const { meta } = useSync.getState();
      if (meta.token && meta.auto) void syncNow();
    }, ms);
  };
  useStore.subscribe((s) => {
    if (s.changeCounter !== lastCounter) {
      lastCounter = s.changeCounter;
      schedule(3000);
    }
  });
  let lastFocus = 0;
  document.addEventListener('visibilitychange', () => {
    const { meta } = useSync.getState();
    if (!meta.token || !meta.auto) return;
    if (document.visibilityState === 'hidden') {
      if (useStore.getState().changeCounter !== meta.syncedCounter) void syncNow();
    } else if (Date.now() - lastFocus > 15000) {
      lastFocus = Date.now();
      void syncNow();
    }
  });
  window.addEventListener('online', () => schedule(500));
  schedule(300);
}
