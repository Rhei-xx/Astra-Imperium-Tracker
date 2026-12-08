import { structureDef } from '../data/game';
import type { Cost, GameState, Res, Resources } from './types';
import { RES } from './types';

export function emptyRes(): Resources {
  return { industry: 0, science: 0, military: 0 };
}

export function toCost(list: Res[]): Cost {
  const c: Cost = {};
  for (const r of list) c[r] = (c[r] ?? 0) + 1;
  return c;
}

export function costTotal(c: Cost): number {
  return RES.reduce((n, r) => n + (c[r] ?? 0), 0);
}

export function addCost(a: Cost, b: Cost): Cost {
  const out: Cost = { ...a };
  for (const r of RES) if (b[r]) out[r] = (out[r] ?? 0) + (b[r] ?? 0);
  return out;
}

export function costText(c: Cost): string {
  const parts = RES.filter((r) => (c[r] ?? 0) > 0).map((r) => `${c[r]} ${r[0].toUpperCase()}${r.slice(1)}`);
  return parts.length ? parts.join(' + ') : 'free';
}

/** Resource pairs that a completed Novastage makes interchangeable. */
export function interchangeable(game: GameState): Res[][] {
  if (game.monuments.novastage < 2) return [];
  const v = game.setup.variants.novastage;
  if (v === 'basic') return [['science', 'military']];
  if (v === 'v2') return [['science', 'industry']];
  return [];
}

/**
 * Works out what to deduct to pay `cost`, allowing substitutions within the given groups.
 * Returns null if the cost can't be paid.
 */
export function planPayment(have: Resources, cost: Cost, groups: Res[][] = []): Resources | null {
  const pay = emptyRes();
  const left: Resources = { ...have };
  // Pay exact resources first.
  const short: Resources = emptyRes();
  for (const r of RES) {
    const need = cost[r] ?? 0;
    const use = Math.min(need, left[r]);
    pay[r] += use;
    left[r] -= use;
    short[r] = need - use;
  }
  // Cover shortfalls with interchangeable resources.
  for (const r of RES) {
    while (short[r] > 0) {
      const group = groups.find((g) => g.includes(r));
      const alt = group?.find((x) => x !== r && left[x] > 0);
      if (!alt) return null;
      pay[alt] += 1;
      left[alt] -= 1;
      short[r] -= 1;
    }
  }
  return pay;
}

/** Pay with any single resource type covering a Military cost (RSS Mars 1 Variant I). */
export function planAnyOneType(have: Resources, amount: number, prefer: Res): Resources | null {
  const order: Res[] = [prefer, ...RES.filter((r) => r !== prefer)];
  for (const r of order) {
    if (have[r] >= amount) {
      const p = emptyRes();
      p[r] = amount;
      return p;
    }
  }
  return null;
}

export function subtractRes(a: Resources, b: Resources): Resources {
  return { industry: a.industry - b.industry, science: a.science - b.science, military: a.military - b.military };
}

/** Structure bonus resources currently built (each gives +2 of a resource type). */
export function bonusResources(game: GameState): Res[] {
  return game.structures.map((s) => structureDef(s).bonus).filter((b): b is Res => !!b);
}

export interface GainResult {
  resources: Resources;
  applied: Resources;
  bonus: Resources;
  wasted: Resources;
}

/**
 * Gain resources as a single gain event: each built bonus Structure adds +2 of its type
 * when at least 1 of that type is gained. Everything is capped at the resource limit.
 */
export function applyGain(game: GameState, gain: Cost, withBonus = true): GainResult {
  const bonus = emptyRes();
  if (withBonus) {
    for (const b of bonusResources(game)) if ((gain[b] ?? 0) > 0) bonus[b] += 2;
  }
  const cap = game.setup.resourceCap;
  const resources = { ...game.resources };
  const applied = emptyRes();
  const wasted = emptyRes();
  for (const r of RES) {
    const want = (gain[r] ?? 0) + bonus[r];
    const next = Math.min(cap, resources[r] + want);
    applied[r] = next - resources[r];
    wasted[r] = want - applied[r];
    resources[r] = next;
  }
  return { resources, applied, bonus, wasted };
}

export function gainText(g: GainResult): string {
  const parts: string[] = [];
  for (const r of RES) {
    if (g.applied[r] || g.wasted[r]) {
      let p = `+${g.applied[r]} ${r}`;
      if (g.bonus[r]) p += ` (incl. +${g.bonus[r]} bonus)`;
      if (g.wasted[r]) p += ` (${g.wasted[r]} over the cap)`;
      parts.push(p);
    }
  }
  return parts.join(', ') || 'nothing';
}

export function payText(p: Resources): string {
  const parts = RES.filter((r) => p[r] > 0).map((r) => `-${p[r]} ${r}`);
  return parts.join(', ') || 'nothing';
}
