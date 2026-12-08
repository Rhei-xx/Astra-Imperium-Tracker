import { BASE_CARDS, type CardDef } from '../data/cards';
import { C3_REPAIRS, invaderDef, leaderDef, monumentName, structureDef, TRIBE_COSTS, type InvasionOption } from '../data/game';
import { CAMPAIGNS, scenarioById, type ScenarioMods } from '../data/scenarios';
import {
  addCost,
  applyGain,
  costText,
  gainText,
  interchangeable,
  payText,
  planAnyOneType,
  planPayment,
  subtractRes,
  toCost,
} from './resources';
import type {
  CampaignNo,
  Cost,
  Difficulty,
  GameSetup,
  GameState,
  InvaderId,
  LeaderId,
  MonumentId,
  MonumentVariant,
  Res,
  Resources,
  StructureId,
} from './types';
import { MONUMENT_IDS, RES } from './types';

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function scenarioMods(game: { setup: GameSetup }): ScenarioMods {
  return scenarioById(game.setup.scenarioId)?.mods ?? {};
}

export function defaultVariants(): Record<MonumentId, MonumentVariant> {
  return { novastage: 'basic', quantum: 'basic', orbitUrbis: 'basic', datavault: 'basic', fluxway: 'basic', rssMars: 'basic' };
}

export type EndOfRoundKind = 'invasion' | 'repairs' | 'tribes' | 'hordes' | 'none';

export function endOfRoundKind(game: GameState): EndOfRoundKind {
  if (game.setup.campaign === 4 && game.setup.mode === 'campaign') return 'tribes';
  if (game.setup.campaign === 3 && game.setup.mode === 'campaign') return 'repairs';
  if (game.setup.invader === 'gallax') return 'hordes';
  if (game.setup.invader === 'aegis') return 'none';
  return 'invasion';
}

export interface NewGameInput {
  mode: 'standard' | 'campaign';
  campaignRunId?: string;
  campaign?: CampaignNo;
  scenarioId?: string;
  difficulty?: Difficulty;
  variants: Record<MonumentId, MonumentVariant>;
  leader: LeaderId;
  invader: InvaderId;
}

/** Number of Action cards in the full deck at game start. */
export function initialDeckSize(input: NewGameInput, mods: ScenarioMods): number {
  if (input.mode === 'campaign' && input.campaign === 4) {
    // 9 non-Monument cards + the Monument cards allowed in + 2 Adapt and Learn.
    return 9 + (mods.monumentsInDeck ?? 1) + 2 + (input.leader === 'kallax' ? 1 : 0);
  }
  let n = BASE_CARDS.length; // 21 (Campaign 3 swaps 4 cards for 4, so it stays 21)
  n += invaderDef(input.invader).deckDelta;
  if (input.leader === 'kallax') n += 1;
  n += mods.deckDelta ?? 0;
  return n;
}

export function newGame(input: NewGameInput): GameState {
  const sc = scenarioById(input.scenarioId);
  const mods = sc?.mods ?? {};
  const campaign = input.mode === 'campaign' ? input.campaign : undefined;
  const variants = { ...input.variants };
  if (input.invader === 'gallax') variants.rssMars = 'artillery';
  else if (variants.rssMars === 'artillery') variants.rssMars = 'basic';
  if (variants.fluxway === 'c3' && campaign !== 3) variants.fluxway = 'basic';

  const setup: GameSetup = {
    mode: input.mode,
    campaignRunId: input.campaignRunId,
    campaign,
    scenarioId: input.scenarioId,
    difficulty: input.difficulty,
    variants,
    leader: input.leader,
    invader: input.invader,
    resourceCap: mods.resourceCap ?? 9,
    rounds: campaign === 4 ? 4 : 3,
  };

  const startEach = input.leader === 'voidspasian' ? 0 : 1 + (mods.startResourceBonus ?? 0);
  const resources: Resources = { industry: startEach, science: startEach, military: startEach };
  const monuments = Object.fromEntries(MONUMENT_IDS.map((m) => [m, mods.monumentsStartHalf ? 1 : 0])) as Record<MonumentId, number>;
  if (mods.startArtillery) monuments.rssMars = 2;

  let locations = mods.startLocations ?? 1;
  if (input.invader === 'gallax') locations = Math.max(locations, 4);
  if (campaign === 4) locations = Math.max(locations, 2);

  const deckTotal = initialDeckSize(input, mods) - (mods.startStructures?.length ?? 0);
  const round1Deck = input.leader === 'commodorus' ? deckTotal - 5 : deckTotal;

  const game: GameState = {
    id: uid(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    setup,
    phase: 'playing',
    round: 1,
    turn: 0,
    deckTotal,
    // Commodorus (Plague): Structure cards start in the discard pile, so round 1 is 5 cards shorter.
    deckRemaining: round1Deck,
    resources,
    locations,
    monuments,
    structures: [...(mods.startStructures ?? [])],
    scenarioCubes: 0,
    repelledByMilitary: 0,
    invasionsFaced: 0,
    adjustVP: 0,
    notes: '',
    log: [],
  };
  if (campaign === 3) game.c3 = { planet: 0, takeOffs: 0, probes: 0, planetVP: 0 };
  if (campaign === 4) game.c4 = { lockedDeck: 12 - (mods.monumentsInDeck ?? 1) - 2, tribes: Array(8).fill(false) };
  if (input.invader !== 'standard') {
    game.inv = {
      peaceGainIcons: 0,
      peaceAgreements: 0,
      strikePoints: 0,
      rescued: 0,
      romanDominance: 0,
      hellenDominance: 0,
      khemexActive: Array(6).fill(true),
      hordes: input.invader === 'gallax' ? 6 : 0,
      legions: 0,
      fortified: 0,
    };
  }
  const label = sc ? `${sc.label} ${sc.name}` : 'Standard game';
  log(game, `New game: ${label}. Deck: ${game.deckRemaining} cards.`);
  return beginTurn(game);
}

export function log(game: GameState, text: string): void {
  game.log = [...game.log, { t: Date.now(), round: game.round, text }].slice(-300);
}

function clone(game: GameState): GameState {
  return structuredClone(game);
}

/** Start-of-turn effects (Commodorus: Hercules). Mutates a fresh copy. */
export function beginTurn(game: GameState): GameState {
  if (game.setup.leader !== 'commodorus' || game.deckRemaining <= 0) return game;
  const zero = RES.filter((r) => game.resources[r] === 0);
  if (!zero.length) return game;
  const g = clone(game);
  for (const r of zero) g.resources[r] = Math.min(g.setup.resourceCap, 1);
  log(g, `Hercules: +1 ${zero.join(', +1 ')} (was at 0).`);
  return g;
}

/** Cost of a Monument action for this card, after scenario modifiers. */
export function monumentActionCost(game: GameState, card: CardDef): Cost {
  let cost = toCost(card.cost ?? []);
  const mods = scenarioMods(game);
  if (mods.monumentExtraIndustry) cost = addCost(cost, { industry: mods.monumentExtraIndustry });
  if (game.setup.scenarioId === 'V.IV-legions' && card.monument && game.monuments[card.monument] === 1 && card.cost?.length) {
    const right = card.cost[card.cost.length - 1];
    cost = addCost(cost, { [right]: 1 });
  }
  return cost;
}

export function structureActionCost(game: GameState, card: CardDef): Cost {
  let cost = toCost(card.cost ?? []);
  if (game.setup.invader === 'khemex' && game.inv?.khemexActive[4]) cost = addCost(cost, { industry: 1 });
  return cost;
}

export function conquestCost(game: GameState): number {
  let m = game.locations;
  if (game.setup.leader === 'starjan') m += 2;
  if (game.setup.invader === 'khemex' && game.inv?.khemexActive[0]) m += 1;
  return m;
}

export function canBuildStructures(game: GameState): boolean {
  return game.setup.leader !== 'commodorus';
}

export type PlayChoice =
  | { mode: 'gain'; gain: Res[]; withBonus: boolean; treason?: Res; label: string }
  | { mode: 'monument'; card: CardDef; payment: Resources }
  | { mode: 'structure'; card: CardDef; payment: Resources; scenarioCube?: boolean }
  | { mode: 'conquest'; gained: Res[]; withBonus: boolean; payment: Resources }
  | { mode: 'tribute'; res: Res; withBonus: boolean; corruptionCube?: Resources }
  | { mode: 'takeOff'; payment: Resources; gained?: Res; planetVP: number; withBonus: boolean }
  | { mode: 'probe'; payment: Resources; success: boolean }
  | { mode: 'custom'; delta: Partial<Resources>; label: string };

/** Applies a card play (one turn) and advances the turn counter. */
export function playTurn(game: GameState, choice: PlayChoice, opts: { endTurn?: boolean } = {}): GameState {
  let g = clone(game);
  switch (choice.mode) {
    case 'gain': {
      const gain = toCost(choice.gain);
      if (choice.treason) gain[choice.treason] = (gain[choice.treason] ?? 0) + 1;
      const res = applyGain(g, gain, choice.withBonus);
      g.resources = res.resources;
      if (choice.treason) {
        g.deckTotal = Math.max(0, g.deckTotal - 1);
        log(g, `${choice.label} for Resources (removed by Treason Trials): ${gainText(res)}.`);
      } else {
        log(g, `${choice.label} for Resources: ${gainText(res)}.`);
      }
      break;
    }
    case 'monument': {
      const m = choice.card.monument!;
      g.resources = subtractRes(g.resources, choice.payment);
      g.monuments[m] = Math.min(2, g.monuments[m] + 1);
      const name = monumentName(m, g.setup.variants[m]);
      log(g, `${name}: ${payText(choice.payment)} → cube ${g.monuments[m]}/2${g.monuments[m] === 2 ? ' (completed!)' : ''}.`);
      break;
    }
    case 'structure': {
      const s = choice.card.structure!;
      g.resources = subtractRes(g.resources, choice.payment);
      if (!g.structures.includes(s)) g.structures.push(s);
      g.deckTotal = Math.max(0, g.deckTotal - 1);
      log(g, `Built ${structureDef(s).name}: ${payText(choice.payment)}.`);
      if (choice.scenarioCube && g.resources.industry >= 2) {
        g.resources.industry -= 2;
        g.scenarioCubes += 1;
        log(g, `Paid 2 Industry to add a cube to the scenario card (${g.scenarioCubes}).`);
      }
      break;
    }
    case 'conquest': {
      g.resources = subtractRes(g.resources, choice.payment);
      g.locations += 1;
      const res = applyGain(g, toCost(choice.gained), choice.withBonus);
      g.resources = res.resources;
      log(g, `Conquered a location (${payText(choice.payment)}). Now ${g.locations} locations. ${gainText(res)}.`);
      break;
    }
    case 'tribute': {
      const n = g.locations;
      const res = applyGain(g, { [choice.res]: n }, choice.withBonus);
      g.resources = res.resources;
      log(g, `Call for Tribute (${n} locations): ${gainText(res)}.`);
      if (choice.corruptionCube) {
        g.resources = subtractRes(g.resources, choice.corruptionCube);
        g.scenarioCubes += 1;
        log(g, `Corruption: ${payText(choice.corruptionCube)} → scenario card cube ${g.scenarioCubes}.`);
      }
      break;
    }
    case 'takeOff': {
      const c3 = g.c3 ?? { planet: 0, takeOffs: 0, probes: 0, planetVP: 0 };
      g.resources = subtractRes(g.resources, choice.payment);
      c3.planet = Math.min(7, c3.planet + 1);
      c3.takeOffs += 1;
      c3.planetVP = choice.planetVP;
      g.c3 = c3;
      let text = `Took off (${payText(choice.payment)}) → ${c3.planet === 7 ? 'Constantius' : `planet ${c3.planet}`}`;
      if (choice.gained) {
        const res = applyGain(g, { [choice.gained]: 1 }, choice.withBonus);
        g.resources = res.resources;
        text += `, ${gainText(res)}`;
      }
      log(g, text + '.');
      break;
    }
    case 'probe': {
      const c3 = g.c3 ?? { planet: 0, takeOffs: 0, probes: 0, planetVP: 0 };
      g.resources = subtractRes(g.resources, choice.payment);
      if (choice.success) c3.probes += 1;
      g.c3 = c3;
      log(g, `Launched a probe (${payText(choice.payment)}): ${choice.success ? 'landed!' : 'missed.'} Probes: ${c3.probes}.`);
      break;
    }
    case 'custom': {
      for (const r of RES) {
        const d = choice.delta[r] ?? 0;
        g.resources[r] = Math.max(0, Math.min(g.setup.resourceCap, g.resources[r] + d));
      }
      log(g, choice.label);
      break;
    }
  }
  if (opts.endTurn !== false) g = endTurn(g);
  g.updatedAt = Date.now();
  return g;
}

export function endTurn(game: GameState): GameState {
  const g = clone(game);
  const drawn = Math.min(3, g.deckRemaining);
  g.deckRemaining -= drawn;
  g.turn += 1;
  return beginTurn(g);
}

// ---------------------------------------------------------------- Invasions

export interface InvasionChoice {
  key: string;
  label: string;
  detail: string;
  affordable: boolean;
  payment?: Resources;
  loseLocations?: number;
  repelledByMilitary?: boolean;
}

export interface InvasionPlan {
  act: number;
  ignoredByRssMars: boolean;
  /** How many times the Invasion must be resolved (Crisis = 2). */
  times: number;
  choices: InvasionChoice[];
  notes: string[];
}

function adjustOption(game: GameState, o: InvasionOption): InvasionOption {
  if (o.kind === 'pay') {
    let cost = { ...o.cost };
    if (game.setup.invader === 'dawnward' && cost.military) {
      const x = 2 * (game.inv?.peaceGainIcons ?? 0);
      cost.military = Math.max(0, cost.military - x);
    }
    if (game.setup.invader === 'khemex' && game.inv?.khemexActive[1] && cost.military) {
      cost = addCost(cost, { military: 1 });
    }
    return { ...o, cost };
  }
  if (game.setup.invader === 'khemex' && game.inv?.khemexActive[1]) return { ...o, locations: o.locations + 1 };
  return o;
}

export function rssMarsIgnores(game: GameState): boolean {
  return (
    game.monuments.rssMars >= 2 &&
    game.setup.variants.rssMars === 'basic' &&
    game.setup.invader !== 'dawnward'
  );
}

export function invasionPlan(game: GameState, prefer: Res = 'military'): InvasionPlan {
  const act = Math.min(3, game.round);
  const def = invaderDef(game.setup.invader);
  const opts = (def.acts[act - 1] ?? []).map((o) => adjustOption(game, o));
  const mods = scenarioMods(game);
  const notes: string[] = [];
  const ignored = rssMarsIgnores(game) && !mods.invasionTwice;
  const times = mods.invasionTwice ? (rssMarsIgnores(game) ? 1 : 2) : 1;
  if (mods.invasionTwice) notes.push(rssMarsIgnores(game) ? 'Crisis: RSS Mars 1 cancels one of the two Invasions.' : 'Crisis: this Invasion is resolved twice.');
  if (game.setup.invader === 'dawnward' && game.inv?.peaceGainIcons) notes.push(`Peace agreements reduce the Military cost by ${2 * game.inv.peaceGainIcons}.`);
  if (game.setup.invader === 'khemex' && game.inv?.khemexActive[1]) notes.push('Khemex location B: +1 Military cost and +1 control cube lost.');
  const v1 = game.monuments.rssMars >= 2 && game.setup.variants.rssMars === 'v1';
  const groups = interchangeable(game);
  const choices: InvasionChoice[] = opts.map((o, i) => {
    if (o.kind === 'pay') {
      let payment = planPayment(game.resources, o.cost, groups);
      const onlyMilitary = RES.every((r) => r === 'military' || !o.cost[r]);
      if (!payment && v1 && onlyMilitary) payment = planAnyOneType(game.resources, o.cost.military ?? 0, prefer);
      return {
        key: `pay${i}`,
        label: o.label ?? `Pay ${costText(o.cost)}`,
        detail: payment ? `You pay ${payText(payment)}.` : 'You cannot afford this.',
        affordable: !!payment,
        payment: payment ?? undefined,
        repelledByMilitary: onlyMilitary,
      };
    }
    const after = game.locations - o.locations;
    return {
      key: `lose${i}`,
      label: `Lose ${o.locations} location${o.locations > 1 ? 's' : ''}`,
      detail: after < 1 ? 'You would lose Rome. That ends the game in defeat.' : `You'd keep ${after} location${after > 1 ? 's' : ''}.`,
      affordable: true,
      loseLocations: o.locations,
    };
  });
  if (v1) notes.push('RSS Mars 1 (Variant I): you may cover the Military cost with any one Resource type.');
  return { act, ignoredByRssMars: ignored, times, choices, notes };
}

export function applyInvasionChoice(game: GameState, choice: InvasionChoice): GameState {
  const g = clone(game);
  const mods = scenarioMods(g);
  g.invasionsFaced += 1;
  if (choice.payment) {
    g.resources = subtractRes(g.resources, choice.payment);
    if (choice.repelledByMilitary) g.repelledByMilitary += 1;
    log(g, `Invasion (Act ${Math.min(3, g.round)}): paid ${payText(choice.payment)}.`);
  } else if (choice.loseLocations) {
    g.locations -= choice.loseLocations;
    log(g, `Invasion (Act ${Math.min(3, g.round)}): lost ${choice.loseLocations} location(s).`);
    if (mods.loseIfLocationLost) {
      g.phase = 'lost';
      g.lostReason = 'You lost a location (Tyrant scenario rule).';
    }
    if (g.locations < 1) {
      g.locations = 0;
      g.phase = 'lost';
      g.lostReason = 'Rome has fallen.';
    }
  }
  g.updatedAt = Date.now();
  return g;
}

export function ignoreInvasion(game: GameState, reason: string): GameState {
  const g = clone(game);
  g.invasionsFaced += 1;
  log(g, `Invasion (Act ${Math.min(3, g.round)}) ignored: ${reason}.`);
  g.updatedAt = Date.now();
  return g;
}

/** Campaign 3 Repairs card: pay Industry or take the penalty. */
export function repairsInfo(game: GameState) {
  const act = Math.min(3, game.round);
  return { act, ...C3_REPAIRS[act - 1] };
}

export function tribeCost(game: GameState): Cost {
  return TRIBE_COSTS[Math.min(4, game.round) - 1] ?? {};
}

/** Moves to the next round (or to scoring after the last round). */
export function advanceRound(game: GameState): GameState {
  const g = clone(game);
  if (g.phase === 'lost') return g;
  if (g.round >= g.setup.rounds) {
    g.phase = 'scoring';
    log(g, 'Final round complete. Time to score.');
  } else {
    g.round += 1;
    g.turn = 0;
    g.deckRemaining = g.deckTotal;
    g.phase = 'playing';
    log(g, `Round ${g.round} begins. Deck reshuffled: ${g.deckRemaining} cards.`);
  }
  g.updatedAt = Date.now();
  return g.phase === 'playing' ? beginTurn(g) : g;
}

export function misdirectionCheck(game: GameState): { required: Res; ok: boolean } | null {
  if (!scenarioMods(game).misdirection) return null;
  const required: Res = (['science', 'military', 'industry'] as Res[])[Math.min(3, game.round) - 1];
  const max = Math.max(...RES.map((r) => game.resources[r]));
  const ok = game.resources[required] === max && RES.filter((r) => r !== required).every((r) => game.resources[r] < max);
  return { required, ok };
}

export function leaderReminders(game: GameState): string[] {
  const l = leaderDef(game.setup.leader);
  return l.id === 'none' ? [] : [l.strength, l.weakness];
}

export function campaignRounds(c?: CampaignNo): number {
  return c ? CAMPAIGNS[c].rounds : 3;
}

export function setStructure(game: GameState, s: StructureId, built: boolean): GameState {
  const g = clone(game);
  const has = g.structures.includes(s);
  if (built && !has) {
    g.structures.push(s);
    g.deckTotal = Math.max(0, g.deckTotal - 1);
  } else if (!built && has) {
    g.structures = g.structures.filter((x) => x !== s);
    g.deckTotal += 1;
  }
  g.updatedAt = Date.now();
  return g;
}
