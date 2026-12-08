import type { Cost, InvaderId, LeaderId, MonumentId, MonumentVariant, Outcome, Res, StructureId } from '../rules/types';

export const RES_LABEL: Record<Res, string> = { industry: 'Industry', science: 'Science', military: 'Military' };

export interface MonumentDef {
  id: MonumentId;
  name: string;
  row: number;
  col: number;
  variants: Partial<Record<MonumentVariant, string>>;
}

/** Monument board layout: 2 columns x 3 rows, as printed. */
export const MONUMENTS: MonumentDef[] = [
  {
    id: 'novastage',
    name: 'Novastage',
    row: 0,
    col: 0,
    variants: {
      basic: '2 VP. Science and Military are interchangeable when you gain or spend them.',
      v1: '0 VP. When you gain Resources from a card, also gain the Resources from another card in your hand.',
      v2: '3 VP. Science and Industry are interchangeable when you gain or spend them.',
    },
  },
  {
    id: 'quantum',
    name: 'Quantum Barterdeck',
    row: 0,
    col: 1,
    variants: {
      basic: 'VP equal to the Resource you have the least of at game end.',
      v1: '1 VP per set of 3 of one Resource type of your choice.',
      v2: '3 VP for each Resource at exactly 0 at game end.',
    },
  },
  {
    id: 'orbitUrbis',
    name: 'Orbit Urbis',
    row: 1,
    col: 0,
    variants: {
      basic: '1 VP per built Structure.',
      v1: '5 VP minus 1 per built Structure.',
      v2: '1 VP + the VP value of your built Structures again.',
    },
  },
  {
    id: 'datavault',
    name: 'Datavault',
    row: 1,
    col: 1,
    variants: {
      basic: '4 VP.',
      v1: '2 VP for every 3 cubes on Monuments.',
      v2: '2 VP per completed Monument orthogonally adjacent to it.',
    },
  },
  {
    id: 'fluxway',
    name: 'Orbital Fluxway',
    row: 2,
    col: 0,
    variants: {
      basic: '1 VP per controlled location (on top of their normal VP).',
      v1: '4 VP if Rome is the only location you control.',
      v2: '3 VP. When you gain control of a location, gain 2 Resources of your choice instead of 1.',
      c3: 'Campaign 3 tile: 1 VP per landed probe.',
    },
  },
  {
    id: 'rssMars',
    name: 'RSS Mars 1',
    row: 2,
    col: 1,
    variants: {
      basic: '2 VP. Ignore Invasions at the end of each round.',
      v1: '3 VP. During Invasions you may pay any one Resource type to cover the Military cost.',
      v2: '0 VP. After each Invasion, take a free Conquest.',
      artillery: 'Artillery (Gallax Hordes): first stage destroys 1 horde; once built, destroy up to 2 hordes once per round.',
    },
  },
];

export function monumentName(id: MonumentId, variant?: MonumentVariant): string {
  if (id === 'rssMars' && variant === 'artillery') return 'Artillery';
  return MONUMENTS.find((m) => m.id === id)!.name;
}

export const VARIANT_LABEL: Record<MonumentVariant, string> = {
  basic: 'Basic',
  v1: 'Variant I',
  v2: 'Variant II',
  c3: 'Campaign 3',
  artillery: 'Artillery',
};

export interface StructureDef {
  id: StructureId;
  name: string;
  vp: number;
  bonus?: Res;
  cost: Cost;
}

export const STRUCTURES: StructureDef[] = [
  { id: 'training', name: 'Training Facility', vp: 0, bonus: 'military', cost: { industry: 2, military: 1 } },
  { id: 'research', name: 'Research Laboratory', vp: 0, bonus: 'science', cost: { industry: 2, science: 1 } },
  { id: 'solar', name: 'Solar Harvester', vp: 2, cost: { industry: 2, science: 1 } },
  { id: 'holo', name: 'Holo-Muse', vp: 2, cost: { industry: 2, science: 1 } },
  { id: 'mining', name: 'Mining Colony', vp: 0, bonus: 'industry', cost: { industry: 3 } },
];

export function structureDef(id: StructureId): StructureDef {
  return STRUCTURES.find((s) => s.id === id)!;
}

export interface LeaderDef {
  id: LeaderId;
  name: string;
  strength: string;
  weakness: string;
}

export const LEADERS: LeaderDef[] = [
  { id: 'none', name: 'No Leader', strength: '', weakness: '' },
  {
    id: 'calculigula',
    name: 'Calculigula',
    strength: 'Ludicrous Ideas: each Monument with exactly 1 cube scores 2 VP.',
    weakness: 'Wasted Resources: after the 1st and 2nd Invasions, set 2 Resource types of your choice to 0.',
  },
  {
    id: 'commodorus',
    name: 'Commodorus',
    strength: 'Hercules: at the start of each turn, gain 1 of any Resource that is at 0.',
    weakness: 'Plague: you cannot build Structures. Structure cards start in the discard pile.',
  },
  {
    id: 'starjan',
    name: 'Starjan',
    strength: 'Expansionism: each controlled location scores 1 extra VP.',
    weakness: 'Uprisings: each Conquest costs 2 extra Military.',
  },
  {
    id: 'kallax',
    name: 'Kallax Calla',
    strength: 'Edict: add the Edict of Kallax Calla card to the deck (pay 1 Military to copy a card in the discard pile).',
    weakness: 'Cruel Leader: lose 2 VP at game end.',
  },
  {
    id: 'voidspasian',
    name: 'Voidspasian',
    strength: 'Monument Builder: each completed Monument scores 1 extra VP.',
    weakness: 'Rome in Ashes: start the game with all Resources at 0.',
  },
  {
    id: 'cyberius',
    name: 'Cyberius',
    strength: 'Treason Trials: when you play a card for Resources, you may remove it from the game to gain +1 of one of its Resources.',
    weakness: 'From Capri: the third card you draw each turn stays face down until you pay 1 Resource.',
  },
];

export function leaderDef(id: LeaderId): LeaderDef {
  return LEADERS.find((l) => l.id === id) ?? LEADERS[0];
}

export type InvasionOption =
  | { kind: 'pay'; cost: Cost; label?: string }
  | { kind: 'lose'; locations: number };

export interface InvaderDef {
  id: InvaderId;
  name: string;
  /** Act I-III options. Empty when the invader has no invasion phase. */
  acts: InvasionOption[][];
  map?: string;
  summary: string;
  deckDelta: number;
}

export const INVADERS: InvaderDef[] = [
  {
    id: 'standard',
    name: 'Standard Invader board',
    acts: [
      [{ kind: 'pay', cost: { military: 2 } }, { kind: 'lose', locations: 1 }],
      [{ kind: 'pay', cost: { military: 3 } }, { kind: 'lose', locations: 1 }],
      [{ kind: 'pay', cost: { military: 5 } }, { kind: 'lose', locations: 2 }],
    ],
    summary: 'Each round ends with an Invasion: pay Military or lose locations.',
    deckDelta: 0,
  },
  {
    id: 'khemex',
    name: 'Khemex Prime',
    map: 'Galaxia Nova (B)',
    acts: [
      [{ kind: 'pay', cost: { military: 2 } }, { kind: 'lose', locations: 1 }],
      [{ kind: 'pay', cost: { military: 3 } }, { kind: 'lose', locations: 1 }],
      [{ kind: 'pay', cost: { military: 5 } }, { kind: 'lose', locations: 2 }],
    ],
    summary:
      'Khemex controls locations A-F; each active location effect helps Khemex. Khemex scores 5 VP + active effects; you must outscore Khemex.',
    deckDelta: 0,
  },
  {
    id: 'dawnward',
    name: 'The Dawnward Crown',
    acts: [
      [{ kind: 'pay', cost: { military: 4 } }, { kind: 'lose', locations: 2 }],
      [{ kind: 'pay', cost: { military: 10 } }, { kind: 'lose', locations: 3 }],
      [{ kind: 'pay', cost: { military: 17 } }, { kind: 'lose', locations: 4 }],
    ],
    summary:
      'Up to 3 times per round, turn an unresolved card into a peace agreement (pay its Gain). Invasion Military cost is reduced by 2x the Gain icons on active agreements. RSS Mars 1 does not ignore invasions.',
    deckDelta: 0,
  },
  {
    id: 'alpsbreaker',
    name: 'Alpsbreaker Armada',
    map: 'Galaxia Nova (A)',
    acts: [
      [{ kind: 'pay', cost: { industry: 1, military: 1 } }, { kind: 'lose', locations: 1 }],
      [{ kind: 'pay', cost: { industry: 2, military: 1 } }, { kind: 'lose', locations: 1 }],
      [{ kind: 'pay', cost: { industry: 2, military: 3 } }, { kind: 'lose', locations: 2 }],
    ],
    summary: 'Adds 3 Strike Mission cards. You must complete all 3 Strike Points to be eligible to win.',
    deckDelta: 3,
  },
  {
    id: 'aegis',
    name: 'Aegis Hellenarchy',
    acts: [],
    summary:
      'No invasion phase. 7 Skirmish cards join the deck: Fight, Raid or Regroup. Rome needs more Dominance than the Hellenarchy at game end.',
    deckDelta: 7,
  },
  {
    id: 'nordhelm',
    name: 'Nordhelm Ascendancy',
    map: 'Constantius (A)',
    acts: [
      [{ kind: 'pay', cost: { military: 1 } }, { kind: 'lose', locations: 1 }],
      [{ kind: 'pay', cost: { military: 2 } }, { kind: 'lose', locations: 1 }],
      [
        { kind: 'pay', cost: { industry: 2, military: 1, science: 2 }, label: 'Mixed payment' },
        { kind: 'pay', cost: { military: 5 } },
      ],
    ],
    summary: '4 Action cards start captured at locations. Conquer a location to rescue its card. Rescue all 4 or you lose.',
    deckDelta: -4,
  },
  {
    id: 'gallax',
    name: 'The Gallax Hordes',
    map: 'Galaxia Nova (C)',
    acts: [],
    summary:
      'No normal invasions: hordes advance on Rome each round. Use Legions, fortifications and Artillery. Scoring: +2 VP per Legion, -1 VP per horde, fortified locations score 3 VP.',
    deckDelta: 2,
  },
];

export function invaderDef(id: InvaderId): InvaderDef {
  return INVADERS.find((i) => i.id === id) ?? INVADERS[0];
}

/** Khemex Prime location effects A-F: VP Khemex gains while it controls them. */
export const KHEMEX_EFFECTS: { label: string; text: string }[] = [
  { label: 'A', text: 'Khemex +0 VP. Your Conquests cost +1 Military.' },
  { label: 'B', text: 'Khemex +2 VP. Invasions cost +1 Military and remove +1 control cube.' },
  { label: 'C', text: 'Khemex +7 VP. You gain 1 Industry and 1 Science after each Invasion.' },
  { label: 'D', text: 'Khemex +2 VP. Choose 1 of your Monuments to score no VP.' },
  { label: 'E', text: 'Khemex +2 VP. Structures cost +1 Industry to build.' },
  { label: 'F', text: 'Khemex +2 VP per location you control. You score +2 VP per completed Monument.' },
];

export const C3_REPAIRS: { industry: number; alt: string }[] = [
  { industry: 2, alt: 'Discard a built Structure (shuffle it back into the deck)' },
  { industry: 3, alt: 'Remove 1 cube from a Monument' },
  { industry: 5, alt: 'Remove 2 cubes from Monuments' },
];

export const TRIBES: { id: string; label: string }[] = [
  { id: 'dblM', label: 'Double your Military' },
  { id: 'dblS', label: 'Double your Science' },
  { id: 'dblI', label: 'Double your Industry' },
  { id: 'gainI', label: 'Gain 2 Industry; place 3 cards on top of the deck next round' },
  { id: 'gainS', label: 'Gain 2 Science; place 3 cards on the bottom of the deck next round' },
  { id: 'mapToMon', label: 'Move a map cube onto the Monument board' },
  { id: 'monMove', label: 'Move up to 2 Monument cubes to other spaces' },
  { id: 'unlock', label: 'Add the top locked card to your deck next round' },
];

/** Tribe bonus cost per round (Campaign 4). */
export const TRIBE_COSTS: Cost[] = [{}, { military: 1, science: 1, industry: 1 }, { military: 2, science: 2, industry: 2 }, { military: 2, science: 2, industry: 2 }];

/** Trusk Cooperation track: 9 spaces, the value of each space. */
export const TRUSK_TRACK = [1, 1, 2, 2, 3, 3, 4, 4, 4];
export const TRUSK_OUTCOME: Record<number, Outcome> = {
  1: 'overwhelmingDefeat',
  2: 'narrowDefeat',
  3: 'victory',
  4: 'overwhelmingVictory',
};

export const RANKS: { min: number; name: string; color: string }[] = [
  { min: 16, name: 'Augustus', color: 'var(--rank-augustus)' },
  { min: 14, name: 'Julius Caesar', color: 'var(--rank-caesar)' },
  { min: 12, name: 'Marcus Aurelius', color: 'var(--rank-aurelius)' },
  { min: 10, name: 'Tiberius', color: 'var(--rank-tiberius)' },
  { min: -Infinity, name: 'Nero', color: 'var(--rank-nero)' },
];

export function rankFor(vp: number) {
  return RANKS.find((r) => vp >= r.min)!;
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  overwhelmingVictory: 'Overwhelming Victory',
  victory: 'Victory',
  narrowVictory: 'Narrow Victory',
  narrowDefeat: 'Narrow Defeat',
  defeat: 'Defeat',
  overwhelmingDefeat: 'Overwhelming Defeat',
};

export const OUTCOME_REP: Record<Outcome, number> = {
  overwhelmingVictory: 4,
  victory: 2,
  narrowVictory: 1,
  narrowDefeat: -1,
  defeat: -2,
  overwhelmingDefeat: -3,
};

export const OUTCOMES: Outcome[] = [
  'overwhelmingVictory',
  'victory',
  'narrowVictory',
  'narrowDefeat',
  'defeat',
  'overwhelmingDefeat',
];

/** Campaign 3 final result table (by VP of the last scenario). */
export function c3Outcome(vp: number, reachedConstantius: boolean): Outcome {
  if (!reachedConstantius) return 'overwhelmingDefeat';
  if (vp >= 19) return 'overwhelmingVictory';
  if (vp >= 17) return 'victory';
  if (vp >= 16) return 'narrowVictory';
  if (vp >= 13) return 'narrowDefeat';
  return 'defeat';
}
