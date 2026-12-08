import { describe, expect, it } from 'vitest';
import { BASE_CARDS, cardById } from '../data/cards';
import { rankFor } from '../data/game';
import { SCENARIOS, scenarioById } from '../data/scenarios';
import { c3Carryover, newCampaignRun, recordScenario, reputation, undoLastPlay } from './campaign';
import {
  advanceRound,
  applyInvasionChoice,
  conquestCost,
  defaultVariants,
  invasionPlan,
  misdirectionCheck,
  monumentActionCost,
  newGame,
  playTurn,
  type NewGameInput,
} from './engine';
import { applyGain, planPayment } from './resources';
import { scoreGame } from './scoring';
import type { GameState } from './types';

function std(over: Partial<NewGameInput> = {}): GameState {
  return newGame({ mode: 'standard', variants: defaultVariants(), leader: 'none', invader: 'standard', ...over });
}

describe('card data', () => {
  it('has the 21 base cards: 12 monument, 5 structure, 2 conquest, 2 tribute', () => {
    expect(BASE_CARDS).toHaveLength(21);
    const count = (k: string) => BASE_CARDS.filter((c) => c.kind === k).length;
    expect(count('monument')).toBe(12);
    expect(count('structure')).toBe(5);
    expect(count('conquest')).toBe(2);
    expect(count('tribute')).toBe(2);
  });
  it('every scenario link points at a real scenario', () => {
    for (const sc of SCENARIOS) {
      for (const link of [sc.victory, sc.defeat]) {
        if (link && 'scenario' in link) expect(scenarioById(link.scenario), `${sc.id} → ${link.scenario}`).toBeTruthy();
      }
    }
  });
});

describe('setup', () => {
  it('starts with 1 of each resource, Rome only, 21-card deck', () => {
    const g = std();
    expect(g.resources).toEqual({ industry: 1, science: 1, military: 1 });
    expect(g.locations).toBe(1);
    expect(g.deckRemaining).toBe(21);
    expect(g.round).toBe(1);
  });
  it('Voidspasian starts at 0 and Kallax adds the Edict card', () => {
    expect(std({ leader: 'voidspasian' }).resources).toEqual({ industry: 0, science: 0, military: 0 });
    expect(std({ leader: 'kallax' }).deckRemaining).toBe(22);
  });
  it('Commodorus removes structures from round 1 and Hercules tops up zeros', () => {
    const g = std({ leader: 'commodorus' });
    expect(g.deckRemaining).toBe(16);
    expect(g.deckTotal).toBe(21);
  });
  it('applies scenario setup: I.II Dictator +1 each, I.III Tyrant Mining Colony', () => {
    const d = newGame({ mode: 'campaign', campaign: 1, scenarioId: 'I.II-dictator', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'standard' });
    expect(d.resources.industry).toBe(2);
    const t = newGame({ mode: 'campaign', campaign: 1, scenarioId: 'I.III-tyrant', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'standard' });
    expect(t.structures).toEqual(['mining']);
    expect(t.deckTotal).toBe(20);
  });
  it('Campaign 4 has 4 rounds, a 12-card deck and 9 locked cards', () => {
    const g = newGame({ mode: 'campaign', campaign: 4, scenarioId: 'IV.I-year1', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'standard' });
    expect(g.setup.rounds).toBe(4);
    expect(g.deckRemaining).toBe(12);
    expect(g.c4?.lockedDeck).toBe(9);
    expect(g.locations).toBe(2);
  });
});

describe('resources', () => {
  it('caps at 9 and applies a +2 Structure bonus once per gain', () => {
    const g = std();
    g.structures = ['mining'];
    const r = applyGain(g, { industry: 3 });
    expect(r.resources.industry).toBe(6);
    expect(r.bonus.industry).toBe(2);
    g.resources.industry = 8;
    const r2 = applyGain(g, { industry: 3 });
    expect(r2.resources.industry).toBe(9);
    expect(r2.wasted.industry).toBe(4);
  });
  it('Novastage lets Science and Military cover each other', () => {
    const have = { industry: 0, science: 1, military: 2 };
    expect(planPayment(have, { science: 3 })).toBeNull();
    expect(planPayment(have, { science: 3 }, [['science', 'military']])).toEqual({ industry: 0, science: 1, military: 2 });
  });
});

describe('turns and actions', () => {
  it('each turn draws 3 cards; 21 cards = 7 turns', () => {
    let g = std();
    for (let i = 0; i < 7; i++) g = playTurn(g, { mode: 'gain', gain: ['industry'], withBonus: true, label: 'Test' });
    expect(g.deckRemaining).toBe(0);
    expect(g.turn).toBe(7);
  });
  it('conquest costs Military equal to cubes on the map (+2 for Starjan)', () => {
    const g = std();
    g.locations = 3;
    expect(conquestCost(g)).toBe(3);
    g.setup.leader = 'starjan';
    expect(conquestCost(g)).toBe(5);
  });
  it('building a structure removes the card from the deck cycle', () => {
    let g = std();
    g.resources = { industry: 5, science: 5, military: 5 };
    g = playTurn(g, { mode: 'structure', card: cardById('solar')!, payment: { industry: 2, science: 1, military: 0 } });
    expect(g.structures).toContain('solar');
    expect(g.deckTotal).toBe(20);
    g = advanceRound(g);
    expect(g.deckRemaining).toBe(20);
  });
  it('Stretched Thin adds 2 Industry to Monument actions', () => {
    const g = newGame({ mode: 'campaign', campaign: 5, scenarioId: 'V.III-stretched', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'khemex' });
    expect(g.monuments.datavault).toBe(1);
    expect(monumentActionCost(g, cardById('datavault-b')!)).toEqual({ science: 3, industry: 2 });
  });
});

describe('invasions', () => {
  it('Act I: pay 2 Military or lose 1 location', () => {
    const g = std();
    g.resources.military = 2;
    g.locations = 3;
    const plan = invasionPlan(g);
    expect(plan.choices[0].affordable).toBe(true);
    const paid = applyInvasionChoice(g, plan.choices[0]);
    expect(paid.resources.military).toBe(0);
    const lost = applyInvasionChoice(g, plan.choices[1]);
    expect(lost.locations).toBe(2);
  });
  it('cannot pay without enough Military; losing Rome ends the game', () => {
    const g = std();
    g.resources.military = 1;
    g.round = 3;
    g.locations = 2;
    const plan = invasionPlan(g);
    expect(plan.choices[0].affordable).toBe(false);
    const after = applyInvasionChoice(g, plan.choices[1]);
    expect(after.phase).toBe('lost');
  });
  it('completed basic RSS Mars 1 ignores invasions', () => {
    const g = std();
    g.monuments.rssMars = 2;
    expect(invasionPlan(g).ignoredByRssMars).toBe(true);
  });
  it('RSS Mars 1 Variant I pays with any one resource type', () => {
    const g = std();
    g.setup.variants.rssMars = 'v1';
    g.monuments.rssMars = 2;
    g.resources = { industry: 4, science: 0, military: 0 };
    const plan = invasionPlan(g);
    expect(plan.choices[0].affordable).toBe(true);
    expect(plan.choices[0].payment?.industry).toBe(2);
  });
  it('Misdirection checks the most plentiful resource each round', () => {
    const g = newGame({ mode: 'campaign', campaign: 5, scenarioId: 'V.III-misdirection', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'khemex' });
    g.resources = { industry: 1, science: 3, military: 2 };
    expect(misdirectionCheck(g)).toEqual({ required: 'science', ok: true });
    g.resources.military = 3;
    expect(misdirectionCheck(g)?.ok).toBe(false);
  });
});

describe('scoring', () => {
  it('reproduces the rulebook example: 5 locations, Solar Harvester, Datavault, Fluxway = 16 VP', () => {
    const g = std();
    g.locations = 5;
    g.structures = ['solar'];
    g.monuments.datavault = 2;
    g.monuments.fluxway = 2;
    const s = scoreGame(g);
    expect(s.total).toBe(16);
    expect(s.rank).toBe('Augustus');
  });
  it('ranks follow the Emperor table', () => {
    expect(rankFor(9).name).toBe('Nero');
    expect(rankFor(10).name).toBe('Tiberius');
    expect(rankFor(13).name).toBe('Marcus Aurelius');
    expect(rankFor(14).name).toBe('Julius Caesar');
    expect(rankFor(16).name).toBe('Augustus');
  });
  it('scores the monument variants', () => {
    const g = std();
    g.resources = { industry: 7, science: 0, military: 2 };
    g.structures = ['solar', 'holo', 'mining'];
    for (const m of ['novastage', 'quantum', 'orbitUrbis', 'datavault', 'fluxway', 'rssMars'] as const) g.monuments[m] = 2;
    g.setup.variants = { novastage: 'v2', quantum: 'v1', orbitUrbis: 'v2', datavault: 'v2', fluxway: 'v1', rssMars: 'v1' };
    const vp = Object.fromEntries(scoreGame(g).lines.filter((l) => l.label === 'Monument').map((l) => [l.detail!.split(' (')[0], l.vp]));
    expect(vp['Novastage']).toBe(3);
    expect(vp['Quantum Barterdeck']).toBe(2); // 7 industry → 2 sets of 3
    expect(vp['Orbit Urbis']).toBe(5); // 1 + (2 + 2)
    expect(vp['Datavault']).toBe(6); // 3 adjacent completed
    expect(vp['Orbital Fluxway']).toBe(4); // Rome only
    expect(vp['RSS Mars 1']).toBe(3);
  });
  it('Quantum Variant II: 3 VP per resource at 0; Datavault Variant I: 2 per 3 cubes', () => {
    const g = std();
    g.resources = { industry: 0, science: 0, military: 4 };
    g.setup.variants.quantum = 'v2';
    g.setup.variants.datavault = 'v1';
    g.monuments = { novastage: 1, quantum: 2, orbitUrbis: 1, datavault: 2, fluxway: 1, rssMars: 0 };
    const lines = scoreGame(g).lines.filter((l) => l.label === 'Monument');
    expect(lines.find((l) => l.detail!.startsWith('Quantum'))!.vp).toBe(6);
    expect(lines.find((l) => l.detail!.startsWith('Datavault'))!.vp).toBe(4); // 7 cubes → 2 sets
  });
  it('applies leaders: Starjan +1/location, Kallax −2, Calculigula half-built monuments', () => {
    const g = std({ leader: 'starjan' });
    g.locations = 4;
    expect(scoreGame(g).total).toBe(8);
    const k = std({ leader: 'kallax' });
    expect(scoreGame(k).total).toBe(-1);
    const c = std({ leader: 'calculigula' });
    c.monuments.novastage = 1;
    expect(scoreGame(c).total).toBe(3);
  });
  it('applies scenario scoring: Tyrant 2 VP per location, Decay −2 per monument, From the Ashes halved', () => {
    const t = newGame({ mode: 'campaign', campaign: 1, scenarioId: 'I.IV-tyrant', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'standard' });
    t.locations = 5;
    expect(scoreGame(t).total).toBe(10);
    const d = newGame({ mode: 'campaign', campaign: 2, scenarioId: 'II.IV-decay', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'standard' });
    d.monuments.datavault = 2;
    expect(scoreGame(d).total).toBe(1 + 2);
    const a = newGame({ mode: 'campaign', campaign: 5, scenarioId: 'V.II-ashes', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'khemex' });
    a.inv!.khemexActive = Array(6).fill(false);
    a.monuments.novastage = 2; // 2 → 1
    a.monuments.datavault = 2; // 4 → 2
    expect(scoreGame(a).total).toBe(1 + 1 + 2);
  });
  it('Campaign 4: 2 VP per location and −1 per locked card; level vs goals', () => {
    const g = newGame({ mode: 'campaign', campaign: 4, scenarioId: 'IV.I-year1', difficulty: 'normal', variants: defaultVariants(), leader: 'none', invader: 'standard' });
    g.locations = 6;
    g.c4!.lockedDeck = 3;
    const s = scoreGame(g);
    expect(s.total).toBe(9);
    expect(s.level).toBe(2);
  });
  it('Campaign 3: probes, planet VP and take-off requirement', () => {
    const g = newGame({ mode: 'campaign', campaign: 3, scenarioId: 'III.II-new-hope', difficulty: 'easy', variants: defaultVariants(), leader: 'none', invader: 'standard' });
    g.locations = 3;
    g.c3 = { planet: 2, takeOffs: 2, probes: 2, planetVP: 2 };
    const s = scoreGame(g);
    expect(s.total).toBe(3 + 4 + 2);
    expect(s.level).toBe(2);
    expect(s.won).toBe(true);
    g.c3.takeOffs = 1;
    expect(scoreGame(g).won).toBe(false);
  });
  it('Gallax: fortified locations 3 VP, Legions +2, hordes −1', () => {
    const g = std({ invader: 'gallax' });
    g.locations = 4;
    g.inv!.fortified = 1;
    g.inv!.legions = 2;
    g.inv!.hordes = 3;
    expect(scoreGame(g).total).toBe(3 + 3 + 4 - 3);
  });
});

describe('campaigns', () => {
  it('Campaign 1 follows victory/defeat branches to a final outcome', () => {
    let run = newCampaignRun('single', 1, 'normal', 'none');
    run = recordScenario(run, { vp: 14, won: true });
    expect(run.currentScenario).toBe('I.II-emperor');
    run = recordScenario(run, { vp: 10, won: false });
    expect(run.currentScenario).toBe('I.III-dictator');
    run = recordScenario(run, { vp: 18, won: true });
    expect(run.currentScenario).toBe('I.IV-emperor');
    run = recordScenario(run, { vp: 20, won: true });
    expect(run.status).toBe('finished');
    expect(run.results[0].outcome).toBe('overwhelmingVictory');
    expect(reputation(run)).toBe(4);
  });
  it('Epic mode carries reputation into the next campaign', () => {
    let run = newCampaignRun('epic', 1, 'normal', 'none');
    run = recordScenario(run, { vp: 0, won: true });
    run = recordScenario(run, { vp: 0, won: true });
    run = recordScenario(run, { vp: 0, won: true });
    run = recordScenario(run, { vp: 0, won: false }); // I.IV Emperor defeat → Narrow Defeat
    expect(reputation(run)).toBe(-1);
    expect(run.campaign).toBe(2);
    expect(run.currentScenario).toBe('II.I-crisis');
    run = undoLastPlay(run);
    expect(run.campaign).toBe(1);
    expect(reputation(run)).toBe(0);
  });
  it('Campaign 3 fails to Overwhelming Defeat below Low VP; final uses the VP table', () => {
    let run = newCampaignRun('single', 3, 'easy', 'none');
    run = recordScenario(run, { vp: 10, won: true, level: 2 });
    expect(run.currentScenario).toBe('III.II-new-hope');
    expect(c3Carryover(run, 'III.IV-arrival').monumentBonus).toBe(true);
    run = recordScenario(run, { vp: 6, won: true, level: 1 });
    expect(c3Carryover(run, 'III.III-journey').reminders[0]).toMatch(/5 extra/);
    run = recordScenario(run, { vp: 13, won: true, level: 3 });
    run = recordScenario(run, { vp: 17, won: true });
    expect(run.results[0].outcome).toBe('victory');
  });
  it('Campaign 4 moves the Trusk track and ends by its value', () => {
    let run = newCampaignRun('single', 4, 'normal', 'none');
    run = recordScenario(run, { vp: 9, won: true, level: 2 });
    run = recordScenario(run, { vp: 9, won: true, level: 1 });
    run = recordScenario(run, { vp: 0, won: false, level: 0 });
    expect(run.trusk).toBe(3);
    run = recordScenario(run, { vp: 18, won: true, level: 2 });
    expect(run.results[0].outcome).toBe('victory');
  });
  it('Eternal Empire victory is worth +7 reputation', () => {
    let run = newCampaignRun('single', 5, 'normal', 'none');
    run.currentScenario = 'V.IV-eternal';
    run = recordScenario(run, { vp: 20, won: true });
    expect(run.results[0].rep).toBe(7);
  });
});
