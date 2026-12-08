import type { CampaignRun } from '../rules/campaign';
import type { AppData, HistoryEntry } from './store';

function sameGame(a: { id: string; updatedAt: number } | null, b: { id: string; updatedAt: number } | null) {
  if (!a || !b) return a === b;
  return a.id === b.id && a.updatedAt === b.updatedAt;
}

function mergeById<T extends { id: string }>(local: T[], remote: T[], dead: Set<string>, newer: (a: T, b: T) => T): T[] {
  const map = new Map<string, T>();
  for (const r of remote) if (!dead.has(r.id)) map.set(r.id, r);
  for (const l of local) {
    if (dead.has(l.id)) continue;
    const r = map.get(l.id);
    map.set(l.id, r ? newer(l, r) : l);
  }
  return [...map.values()];
}

export function mergeData(
  local: AppData,
  remote: AppData,
  base: { id: string; updatedAt: number } | null,
): { data: AppData; conflict: boolean } {
  const tomb = new Set([...(local.tombstones ?? []), ...(remote.tombstones ?? [])]);
  const campaigns = mergeById<CampaignRun>(local.campaigns, remote.campaigns, tomb, (a, b) => (a.updatedAt >= b.updatedAt ? a : b)).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
  const history = mergeById<HistoryEntry>(local.history, remote.history, tomb, (a) => a).sort((a, b) => b.date - a.date);
  const l = local.activeGame;
  const r = remote.activeGame;
  const localChanged = !sameGame(l, base);
  const remoteChanged = !sameGame(r, base);
  let activeGame = l;
  let conflict = false;
  if (!remoteChanged) activeGame = l;
  else if (!localChanged) activeGame = r;
  else if (sameGame(l, r)) activeGame = l;
  else conflict = true;
  // A finished game shows up in history; don't resurrect it as active.
  if (activeGame && history.some((h) => h.id === activeGame!.id)) activeGame = null;
  return { data: { activeGame, campaigns, history, tombstones: [...tomb].slice(-500) }, conflict };
}

