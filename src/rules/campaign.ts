import { c3Outcome, OUTCOME_REP, TRUSK_OUTCOME, TRUSK_TRACK } from '../data/game';
import { CAMPAIGNS, LINEAR_ORDER, scenarioById } from '../data/scenarios';
import { uid } from './engine';
import type { CampaignNo, Difficulty, LeaderId, Outcome } from './types';

export interface ScenarioPlay {
  id: string;
  date: number;
  scenarioId: string;
  campaign: CampaignNo;
  vp: number;
  won: boolean;
  /** Campaign 3: 0-3 (none/low/middle/high). Campaign 4: 0-2 (none/low/high). */
  level?: number;
  gameId?: string;
  note?: string;
}

export interface CampaignResult {
  campaign: CampaignNo;
  outcome: Outcome;
  rep: number;
  date: number;
}

export interface CampaignRun {
  id: string;
  createdAt: number;
  updatedAt: number;
  kind: 'single' | 'epic';
  difficulty: Difficulty;
  leader: LeaderId;
  campaign: CampaignNo;
  currentScenario: string | null;
  plays: ScenarioPlay[];
  results: CampaignResult[];
  /** Campaign 4 Trusk Cooperation track position (index into TRUSK_TRACK). */
  trusk: number;
  /** Campaign 3 effects earned from scenario backs, by scenario id → level (1-3). */
  c3Earned: Record<string, number>;
  status: 'active' | 'finished';
  note?: string;
}

export function newCampaignRun(kind: 'single' | 'epic', campaign: CampaignNo, difficulty: Difficulty, leader: LeaderId): CampaignRun {
  const c = kind === 'epic' ? 1 : campaign;
  return {
    id: uid(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    kind,
    difficulty,
    leader,
    campaign: c,
    currentScenario: CAMPAIGNS[c].first,
    plays: [],
    results: [],
    trusk: 0,
    c3Earned: {},
    status: 'active',
  };
}

export function reputation(run: CampaignRun): number {
  return run.results.reduce((n, r) => n + r.rep, 0);
}

export interface RecordInput {
  vp: number;
  won: boolean;
  level?: number;
  gameId?: string;
  note?: string;
}

/** What recording this result would lead to (for previews). */
export function nextStep(run: CampaignRun, input: RecordInput): { scenario?: string; outcome?: Outcome; rep?: number } {
  const sc = scenarioById(run.currentScenario ?? undefined);
  if (!sc) return {};
  if (sc.campaign === 3) {
    const order = LINEAR_ORDER[3]!;
    const idx = order.indexOf(sc.id);
    if (sc.stage < 4) {
      if (!input.won) return withRep({ outcome: 'overwhelmingDefeat' });
      return { scenario: order[idx + 1] };
    }
    return withRep({ outcome: input.won ? c3Outcome(input.vp, true) : 'overwhelmingDefeat' });
  }
  if (sc.campaign === 4) {
    const order = LINEAR_ORDER[4]!;
    const idx = order.indexOf(sc.id);
    if (sc.stage < 4) return { scenario: order[idx + 1] };
    const pos = Math.min(TRUSK_TRACK.length - 1, run.trusk + (input.level ?? 0));
    return withRep({ outcome: TRUSK_OUTCOME[TRUSK_TRACK[pos]] });
  }
  const link = input.won ? sc.victory : sc.defeat;
  if (!link) return {};
  if ('scenario' in link) return { scenario: link.scenario };
  const rep = input.won && sc.mods.winRep && link.outcome === 'overwhelmingVictory' ? sc.mods.winRep : undefined;
  return withRep({ outcome: link.outcome }, rep);
}

function withRep(x: { outcome: Outcome }, override?: number) {
  return { ...x, rep: override ?? OUTCOME_REP[x.outcome] };
}

export function recordScenario(run: CampaignRun, input: RecordInput): CampaignRun {
  const sc = scenarioById(run.currentScenario ?? undefined);
  if (!sc || run.status !== 'active') return run;
  const r: CampaignRun = structuredClone(run);
  r.plays.push({
    id: uid(),
    date: Date.now(),
    scenarioId: sc.id,
    campaign: sc.campaign,
    vp: input.vp,
    won: input.won,
    level: input.level,
    gameId: input.gameId,
    note: input.note,
  });
  if (sc.campaign === 3 && sc.stage < 4 && input.won && input.level) r.c3Earned[sc.id] = input.level;
  if (sc.campaign === 4) r.trusk = Math.min(TRUSK_TRACK.length - 1, r.trusk + (input.level ?? 0));
  const step = nextStep(run, input);
  if (step.scenario) {
    r.currentScenario = step.scenario;
  } else if (step.outcome) {
    r.results.push({ campaign: sc.campaign, outcome: step.outcome, rep: step.rep ?? OUTCOME_REP[step.outcome], date: Date.now() });
    advanceCampaign(r);
  }
  r.updatedAt = Date.now();
  return r;
}

function advanceCampaign(r: CampaignRun) {
  if (r.kind === 'epic' && r.campaign < 5) {
    r.campaign = (r.campaign + 1) as CampaignNo;
    r.currentScenario = CAMPAIGNS[r.campaign].first;
    r.trusk = 0;
    r.c3Earned = {};
  } else {
    r.currentScenario = null;
    r.status = 'finished';
  }
}

/** Removes the most recent scenario record (and any campaign result it produced). */
export function undoLastPlay(run: CampaignRun): CampaignRun {
  const r: CampaignRun = structuredClone(run);
  const last = r.plays.pop();
  if (!last) return run;
  const lastResult = r.results[r.results.length - 1];
  if (lastResult && lastResult.campaign === last.campaign && lastResult.date >= last.date - 1000) r.results.pop();
  r.campaign = last.campaign;
  r.currentScenario = last.scenarioId;
  r.status = 'active';
  if (last.campaign === 4) {
    r.trusk = 0;
    for (const p of r.plays) if (p.campaign === 4) r.trusk = Math.min(TRUSK_TRACK.length - 1, r.trusk + (p.level ?? 0));
  }
  if (last.campaign === 3) {
    r.c3Earned = {};
    for (const p of r.plays) if (p.campaign === 3 && p.won && p.level && scenarioById(p.scenarioId)!.stage < 4) r.c3Earned[p.scenarioId] = p.level;
  }
  r.updatedAt = Date.now();
  return r;
}

/** Campaign 3: reminders and setup flags from earlier scenario results. */
export function c3Carryover(run: CampaignRun, scenarioId: string): { reminders: string[]; monumentBonus: boolean; probes2VP: boolean; quantumBuilt: boolean; startProbes: number } {
  const order = LINEAR_ORDER[3]!;
  const idx = order.indexOf(scenarioId);
  const reminders: string[] = [];
  let monumentBonus = false;
  let probes2VP = false;
  let quantumBuilt = false;
  let startProbes = 0;
  if (idx < 0) return { reminders, monumentBonus, probes2VP, quantumBuilt, startProbes };
  order.slice(0, idx).forEach((id, i) => {
    const lvl = run.c3Earned[id];
    if (!lvl) return;
    const sc = scenarioById(id)!;
    const text = sc.c3Levels![lvl - 1];
    const isNext = i === idx - 1;
    const isM4 = idx === 3;
    if (lvl === 1 && isNext) {
      reminders.push(text);
      if (id === 'III.III-journey') startProbes = 3;
    }
    if (lvl >= 2 && isM4) {
      reminders.push(text);
      if (id === 'III.I-departure' && lvl === 2) monumentBonus = true;
      if (id === 'III.I-departure' && lvl === 3) quantumBuilt = true;
      if (id === 'III.III-journey' && lvl === 2) probes2VP = true;
    }
  });
  return { reminders, monumentBonus, probes2VP, quantumBuilt, startProbes };
}
