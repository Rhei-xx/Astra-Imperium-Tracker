import type { CampaignNo, Difficulty, Outcome, StructureId } from '../rules/types';

/** Rules the tracker applies automatically for a scenario. */
export interface ScenarioMods {
  startResourceBonus?: number;
  startStructures?: StructureId[];
  startLocations?: number;
  locationVP?: number;
  monumentBonus?: number;
  structureBonus?: number;
  monumentsHalf?: boolean;
  /** Monument actions cost 1 less Resource of your choice. */
  monumentDiscount?: boolean;
  incompleteMonumentPenalty?: number;
  cardCubes?: 'perCube1' | 'ludem' | 'corruption';
  repelVP?: boolean;
  invasionTwice?: boolean;
  inflation?: boolean;
  plunder?: boolean;
  deckDelta?: number;
  resourceCap?: number;
  monumentsStartHalf?: boolean;
  monumentExtraIndustry?: number;
  misdirection?: boolean;
  desperation?: boolean;
  minLocationsToWin?: number;
  winRep?: number;
  loseIfLocationLost?: boolean;
  probeVP?: number;
  minTakeOffs?: number;
  mustReachConstantius?: boolean;
  lockDeckPenalty?: boolean;
  monumentsInDeck?: number;
  hordeVP?: number;
  startArtillery?: boolean;
}

export type ScenarioLink = { scenario: string } | { outcome: Outcome };

export interface ScenarioDef {
  id: string;
  campaign: CampaignNo;
  stage: number;
  label: string;
  name: string;
  /**
   * VP goals per difficulty.
   * Campaigns 1, 2, 5: [goal]. Campaign 3 (stages I-III): [low, middle, high]. Campaign 4: [low, high].
   */
  goals: Record<Difficulty, number[]>;
  victory?: ScenarioLink;
  defeat?: ScenarioLink;
  rules: string[];
  mods: ScenarioMods;
  /** Campaign 3: effects unlocked by reaching Low / Middle / High VP. */
  c3Levels?: [string, string, string];
}

const g = (e: number, n: number, h: number): Record<Difficulty, number[]> => ({ easy: [e], normal: [n], hard: [h] });
const s = (id: string): ScenarioLink => ({ scenario: id });
const o = (outcome: Outcome): ScenarioLink => ({ outcome });

export const CAMPAIGNS: Record<CampaignNo, { name: string; first: string; map: string; rounds: number }> = {
  1: { name: 'Rise of the Empire', first: 'I.I-emperor', map: 'Earth 2255', rounds: 3 },
  2: { name: 'Fall of the Empire', first: 'II.I-crisis', map: 'Earth 2255', rounds: 3 },
  3: { name: 'A Desperate Journey', first: 'III.I-departure', map: 'Campaign 3 star maps', rounds: 3 },
  4: { name: 'Constantius', first: 'IV.I-year1', map: 'Constantius', rounds: 4 },
  5: { name: 'War of All Wars', first: 'V.I-old-friends', map: 'Per Invader mat', rounds: 3 },
};

export const SCENARIOS: ScenarioDef[] = [
  // ---------------- Campaign 1: Rise of the Empire ----------------
  {
    id: 'I.I-emperor', campaign: 1, stage: 1, label: 'I.I', name: 'Emperor', goals: g(11, 13, 15),
    victory: s('I.II-emperor'), defeat: s('I.II-dictator'), rules: ['No special rules.'], mods: {},
  },
  {
    id: 'I.II-emperor', campaign: 1, stage: 2, label: 'I.II', name: 'Emperor', goals: g(13, 15, 17),
    victory: s('I.III-emperor'), defeat: s('I.III-dictator'),
    rules: ['When you build a Structure, you may pay 2 Industry to add a cube to the scenario card. 1 VP per cube.'],
    mods: { cardCubes: 'perCube1' },
  },
  {
    id: 'I.II-dictator', campaign: 1, stage: 2, label: 'I.II', name: 'Dictator', goals: g(13, 15, 17),
    victory: s('I.III-emperor'), defeat: s('I.III-tyrant'),
    rules: ['Start with 1 extra Resource of each type.'], mods: { startResourceBonus: 1 },
  },
  {
    id: 'I.III-emperor', campaign: 1, stage: 3, label: 'I.III', name: 'Emperor', goals: g(15, 17, 19),
    victory: s('I.IV-emperor'), defeat: s('I.IV-dictator'),
    rules: ['Each Invasion repelled by paying Military gives 1 VP. Repel all of them for 1 more VP.'],
    mods: { repelVP: true },
  },
  {
    id: 'I.III-dictator', campaign: 1, stage: 3, label: 'I.III', name: 'Dictator', goals: g(15, 17, 19),
    victory: s('I.IV-emperor'), defeat: s('I.IV-tyrant'),
    rules: ['Start with a Monument of your choice already completed (set it up on the setup screen).'], mods: {},
  },
  {
    id: 'I.III-tyrant', campaign: 1, stage: 3, label: 'I.III', name: 'Tyrant', goals: g(15, 17, 19),
    victory: s('I.IV-dictator'), defeat: s('I.IV-tyrant'),
    rules: ['Start with the Mining Colony already built.'], mods: { startStructures: ['mining'] },
  },
  {
    id: 'I.IV-emperor', campaign: 1, stage: 4, label: 'I.IV', name: 'Emperor', goals: g(17, 19, 21),
    victory: o('overwhelmingVictory'), defeat: o('narrowDefeat'),
    rules: ['Before the game, sort the Action deck into any order you like.'], mods: {},
  },
  {
    id: 'I.IV-dictator', campaign: 1, stage: 4, label: 'I.IV', name: 'Dictator', goals: g(17, 19, 21),
    victory: o('victory'), defeat: o('defeat'),
    rules: ['Each completed Monument scores 2 extra VP.'], mods: { monumentBonus: 2 },
  },
  {
    id: 'I.IV-tyrant', campaign: 1, stage: 4, label: 'I.IV', name: 'Tyrant', goals: g(17, 19, 21),
    victory: o('narrowVictory'), defeat: o('overwhelmingDefeat'),
    rules: ['Each location scores 2 VP instead of 1.', 'If you lose a location, you lose the game.'],
    mods: { locationVP: 2, loseIfLocationLost: true },
  },

  // ---------------- Campaign 2: Fall of the Empire ----------------
  {
    id: 'II.I-crisis', campaign: 2, stage: 1, label: 'II.I', name: 'Crisis', goals: g(14, 16, 18),
    victory: s('II.II-ludem'), defeat: s('II.II-inflation'),
    rules: ['Start with 3 controlled locations of your choice.', 'Each Invasion is resolved twice; RSS Mars 1 cancels only one of them.'],
    mods: { startLocations: 4, invasionTwice: true },
  },
  {
    id: 'II.II-ludem', campaign: 2, stage: 2, label: 'II.II', name: 'Ludem et Circenses', goals: g(12, 14, 16),
    victory: s('II.III-plunder'), defeat: s('II.III-poverty'),
    rules: ['When you play an RSS Mars 1 card, instead of building it you may pay 3 Resources (any mix) to add a cube to the scenario card.', '-2 VP with no cubes on the card; +2 VP with at least 2.'],
    mods: { cardCubes: 'ludem' },
  },
  {
    id: 'II.II-inflation', campaign: 2, stage: 2, label: 'II.II', name: 'Inflation', goals: g(12, 14, 16),
    victory: s('II.III-plunder'), defeat: o('overwhelmingDefeat'),
    rules: ['Before each Invasion, pay 2 Resources of your choice per built Structure, or you lose. RSS Mars 1 cannot cancel this.'],
    mods: { inflation: true },
  },
  {
    id: 'II.III-plunder', campaign: 2, stage: 3, label: 'II.III', name: 'Plunder of the Capital', goals: g(10, 12, 14),
    victory: s('II.IV-decay'), defeat: s('II.IV-corruption'),
    rules: ['During each Invasion, remove a cube from a Monument. RSS Mars 1 cannot cancel this. If you cannot, you lose.'],
    mods: { plunder: true },
  },
  {
    id: 'II.III-poverty', campaign: 2, stage: 3, label: 'II.III', name: 'Poverty', goals: g(10, 12, 14),
    victory: s('II.IV-decay'), defeat: o('defeat'),
    rules: ['Before setup, randomly return 2 Action cards to the box (you may look at them).'], mods: { deckDelta: -2 },
  },
  {
    id: 'II.IV-decay', campaign: 2, stage: 4, label: 'II.IV', name: 'Decay', goals: g(8, 10, 12),
    victory: o('victory'), defeat: s('II.IV-corruption'),
    rules: ['Each completed Monument is worth 2 less VP.'], mods: { monumentBonus: -2 },
  },
  {
    id: 'II.IV-corruption', campaign: 2, stage: 4, label: 'II.IV', name: 'Corruption', goals: g(8, 10, 12),
    victory: o('narrowVictory'), defeat: o('narrowDefeat'),
    rules: ['When you play a Call for Tribute card, you may also pay 2 Science or 1 Military to add a cube to the scenario card.', 'If the card has fewer than 3 cubes at game end, you lose.'],
    mods: { cardCubes: 'corruption' },
  },

  // ---------------- Campaign 3: A Desperate Journey ----------------
  {
    id: 'III.I-departure', campaign: 3, stage: 1, label: 'III.I', name: 'The Departure',
    goals: { easy: [6, 9, 12], normal: [8, 11, 14], hard: [10, 13, 16] },
    rules: ['You must take off to another planet at least once, or you lose.', '2 VP per landed probe.'],
    mods: { minTakeOffs: 1, probeVP: 2 },
    c3Levels: [
      'Next game: the first 3 trajectory corrections of each throw are free.',
      'Mission 4: each completed Monument is worth +1 VP.',
      'Mission 4: start with the Quantum Barterdeck already built.',
    ],
  },
  {
    id: 'III.II-new-hope', campaign: 3, stage: 2, label: 'III.II', name: 'The New Hope',
    goals: { easy: [6, 9, 12], normal: [8, 11, 14], hard: [10, 13, 16] },
    rules: ['You must take off at least twice, or you lose.', '2 VP per landed probe.'],
    mods: { minTakeOffs: 2, probeVP: 2 },
    c3Levels: [
      'Next game: start with 5 extra Resources of your choice.',
      'Mission 4: add a cube to any Monument during setup.',
      'Mission 4: choose 9 cards to place on top of the deck at setup.',
    ],
  },
  {
    id: 'III.III-journey', campaign: 3, stage: 3, label: 'III.III', name: 'The Journey',
    goals: { easy: [6, 9, 12], normal: [8, 11, 14], hard: [10, 13, 16] },
    rules: ['You must take off at least twice, or you lose.', '1 VP per landed probe.'],
    mods: { minTakeOffs: 2, probeVP: 1 },
    c3Levels: [
      'Next game: start with 3 probes on Constantius.',
      'Mission 4: probes earn 2 VP instead of 1.',
      'Mission 4: start with the Structure of your choice already built.',
    ],
  },
  {
    id: 'III.IV-arrival', campaign: 3, stage: 4, label: 'III.IV', name: 'The Arrival', goals: g(14, 16, 18),
    rules: ['You must take off to Constantius, or you lose.', '1 VP per landed probe.'],
    mods: { mustReachConstantius: true, probeVP: 1 },
  },

  // ---------------- Campaign 4: Constantius ----------------
  {
    id: 'IV.I-year1', campaign: 4, stage: 1, label: 'IV.I', name: 'Year 1',
    goals: { easy: [5, 7], normal: [7, 9], hard: [9, 11] },
    rules: ['Start with 1 random Monument card in your deck; the rest go to the Lock Deck.', 'Lose 1 VP per card still in the Lock Deck.'],
    mods: { lockDeckPenalty: true, monumentsInDeck: 1 },
  },
  {
    id: 'IV.II-year2', campaign: 4, stage: 2, label: 'IV.II', name: 'Year 2',
    goals: { easy: [7, 9], normal: [9, 11], hard: [11, 13] },
    rules: ['Choose 2 Monument cards unlocked last scenario to start in your deck; the rest go to the Lock Deck.', 'Lose 1 VP per card still in the Lock Deck.'],
    mods: { lockDeckPenalty: true, monumentsInDeck: 2 },
  },
  {
    id: 'IV.III-year3', campaign: 4, stage: 3, label: 'IV.III', name: 'Year 3',
    goals: { easy: [10, 12], normal: [12, 14], hard: [14, 16] },
    rules: ['Choose 3 Monument cards unlocked last scenario to start in your deck; the rest go to the Lock Deck.', 'Lose 1 VP per card still in the Lock Deck.'],
    mods: { lockDeckPenalty: true, monumentsInDeck: 3 },
  },
  {
    id: 'IV.IV-year4', campaign: 4, stage: 4, label: 'IV.IV', name: 'Year 4',
    goals: { easy: [14, 16], normal: [16, 18], hard: [18, 20] },
    rules: ['Choose 4 Monument cards unlocked last scenario to start in your deck; the rest go to the Lock Deck.', 'Lose 1 VP per card still in the Lock Deck.'],
    mods: { lockDeckPenalty: true, monumentsInDeck: 4 },
  },

  // ---------------- Campaign 5: War of All Wars ----------------
  {
    id: 'V.I-old-friends', campaign: 5, stage: 1, label: 'V.I', name: 'Old Friends', goals: g(11, 13, 15),
    victory: s('V.II-cut-off'), defeat: s('V.II-ashes'), rules: ['No special rules.'], mods: {},
  },
  {
    id: 'V.II-cut-off', campaign: 5, stage: 2, label: 'V.II', name: 'Cut Off', goals: g(13, 15, 17),
    victory: s('V.III-stretched'), defeat: s('V.III-desperation'),
    rules: ['Start with 2 extra Resources of your choice.', 'Each Resource is capped at 6 instead of 9.'],
    mods: { resourceCap: 6 },
  },
  {
    id: 'V.II-ashes', campaign: 5, stage: 2, label: 'V.II', name: 'From the Ashes', goals: g(13, 15, 17),
    victory: s('V.III-misdirection'), defeat: s('V.III-desperation'),
    rules: ['Monument actions cost 1 less Resource of your choice.', 'Monuments score half their VP, rounded up.'],
    mods: { monumentsHalf: true, monumentDiscount: true },
  },
  {
    id: 'V.III-stretched', campaign: 5, stage: 3, label: 'V.III', name: 'Stretched Thin', goals: g(15, 17, 19),
    victory: s('V.IV-eternal'), defeat: s('V.IV-legions'),
    rules: ['All Monuments start half built (1 cube each).', 'Working on a Monument costs 2 extra Industry.', '-3 VP for each incomplete Monument at game end.'],
    mods: { monumentsStartHalf: true, monumentExtraIndustry: 2, incompleteMonumentPenalty: 3 },
  },
  {
    id: 'V.III-misdirection', campaign: 5, stage: 3, label: 'V.III', name: 'Misdirection', goals: g(15, 17, 19),
    victory: s('V.IV-eternal'), defeat: s('V.IV-final-stand'),
    rules: ['Built Structures score +1 VP.', 'At the end of round 1 / 2 / 3, your most plentiful Resource must be Science / Military / Industry, or you lose.'],
    mods: { structureBonus: 1, misdirection: true },
  },
  {
    id: 'V.III-desperation', campaign: 5, stage: 3, label: 'V.III', name: 'Desperation', goals: g(15, 17, 19),
    victory: s('V.IV-legions'), defeat: o('overwhelmingDefeat'),
    rules: ['Start with 1 Monument of your choice already built.', 'At game end, 1 built Monument of your choice subtracts its VP instead of adding it.'],
    mods: { desperation: true },
  },
  {
    id: 'V.IV-eternal', campaign: 5, stage: 4, label: 'V.IV', name: 'Eternal Empire', goals: g(17, 19, 21),
    victory: o('overwhelmingVictory'), defeat: o('narrowDefeat'),
    rules: ['You must control at least 4 locations at game end to win.', 'Winning gives +7 Reputation instead of +4.'],
    mods: { minLocationsToWin: 4, winRep: 7 },
  },
  {
    id: 'V.IV-legions', campaign: 5, stage: 4, label: 'V.IV', name: 'Strength of Legions', goals: g(17, 19, 21),
    victory: o('victory'), defeat: o('defeat'),
    rules: ["Building a Monument's second stage costs 1 more of the action's rightmost Resource.", 'Gain 1 Industry when you defeat a horde with a March.'],
    mods: {},
  },
  {
    id: 'V.IV-final-stand', campaign: 5, stage: 4, label: 'V.IV', name: 'Final Stand', goals: g(17, 19, 21),
    victory: o('narrowVictory'), defeat: o('overwhelmingDefeat'),
    rules: ['Start with the Artillery Monument already built.', 'Hordes are -2 VP each instead of -1 at game end.'],
    mods: { startArtillery: true, hordeVP: -2 },
  },
];

/** Campaign 3 and 4 follow a fixed order regardless of result. */
export const LINEAR_ORDER: Partial<Record<CampaignNo, string[]>> = {
  3: ['III.I-departure', 'III.II-new-hope', 'III.III-journey', 'III.IV-arrival'],
  4: ['IV.I-year1', 'IV.II-year2', 'IV.III-year3', 'IV.IV-year4'],
};

export function scenarioById(id: string | undefined): ScenarioDef | undefined {
  return id ? SCENARIOS.find((sc) => sc.id === id) : undefined;
}

export function scenarioTitle(sc: ScenarioDef): string {
  return `${sc.label} ${sc.name}`;
}
