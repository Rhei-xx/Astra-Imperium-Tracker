import type { MonumentId, Res, StructureId } from '../rules/types';

export type CardKind =
  | 'monument'
  | 'structure'
  | 'conquest'
  | 'tribute'
  | 'takeOff'
  | 'probe'
  | 'edict'
  | 'other';

export interface CardDef {
  id: string;
  name: string;
  kind: CardKind;
  /** Resources gained when played for Resources. */
  gain: Res[];
  /** Fixed resource cost of the Action (monuments and structures). */
  cost?: Res[];
  monument?: MonumentId;
  structure?: StructureId;
  /** Call for Tribute: which resource is gained per controlled location. */
  tribute?: Res;
  /** Which campaign/module adds the card (omitted for the 21 base cards). */
  module?: 'c3' | 'gallax' | 'kallax';
}

const I: Res = 'industry';
const S: Res = 'science';
const M: Res = 'military';

/** The 21 base Action cards, as printed (gain icons and pay icons). */
export const BASE_CARDS: CardDef[] = [
  { id: 'novastage-a', name: 'Novastage', kind: 'monument', monument: 'novastage', gain: [S, S], cost: [I, I, I] },
  { id: 'novastage-b', name: 'Novastage', kind: 'monument', monument: 'novastage', gain: [I, S], cost: [S, S, S] },
  { id: 'quantum-a', name: 'Quantum Barterdeck', kind: 'monument', monument: 'quantum', gain: [I, I], cost: [I, I, S] },
  { id: 'quantum-b', name: 'Quantum Barterdeck', kind: 'monument', monument: 'quantum', gain: [I, M], cost: [S, S, S] },
  { id: 'orbitUrbis-a', name: 'Orbit Urbis', kind: 'monument', monument: 'orbitUrbis', gain: [I, M], cost: [S, S, S] },
  { id: 'orbitUrbis-b', name: 'Orbit Urbis', kind: 'monument', monument: 'orbitUrbis', gain: [I, I], cost: [I, I, M] },
  { id: 'datavault-a', name: 'Datavault', kind: 'monument', monument: 'datavault', gain: [S, S], cost: [I, S, S] },
  { id: 'datavault-b', name: 'Datavault', kind: 'monument', monument: 'datavault', gain: [S, I], cost: [S, S, S] },
  { id: 'fluxway-a', name: 'Orbital Fluxway', kind: 'monument', monument: 'fluxway', gain: [M, M], cost: [I, I, M] },
  { id: 'fluxway-b', name: 'Orbital Fluxway', kind: 'monument', monument: 'fluxway', gain: [S, M], cost: [S, S, S] },
  { id: 'rssMars-a', name: 'RSS Mars 1', kind: 'monument', monument: 'rssMars', gain: [I, M], cost: [S, S, S] },
  { id: 'rssMars-b', name: 'RSS Mars 1', kind: 'monument', monument: 'rssMars', gain: [M, M], cost: [I, I, M] },
  { id: 'training', name: 'Training Facility', kind: 'structure', structure: 'training', gain: [M, M, S], cost: [I, I, M] },
  { id: 'research', name: 'Research Laboratory', kind: 'structure', structure: 'research', gain: [I, S, S], cost: [I, I, S] },
  { id: 'solar', name: 'Solar Harvester', kind: 'structure', structure: 'solar', gain: [I, M, S], cost: [I, I, S] },
  { id: 'holo', name: 'Holo-Muse', kind: 'structure', structure: 'holo', gain: [I, M, S], cost: [I, I, S] },
  { id: 'mining', name: 'Mining Colony', kind: 'structure', structure: 'mining', gain: [I, I, I], cost: [I, I, I] },
  { id: 'conquest-a', name: 'Conquest', kind: 'conquest', gain: [I, S] },
  { id: 'conquest-b', name: 'Conquest', kind: 'conquest', gain: [I, I] },
  { id: 'tribute-a', name: 'Call for Tribute', kind: 'tribute', tribute: S, gain: [I, I] },
  { id: 'tribute-b', name: 'Call for Tribute', kind: 'tribute', tribute: I, gain: [I, S] },
];

/** Extra cards used by specific campaigns or modules. */
export const EXTRA_CARDS: CardDef[] = [
  { id: 'takeoff-a', name: 'Take Off', kind: 'takeOff', gain: [I, I], module: 'c3' },
  { id: 'takeoff-b', name: 'Take Off', kind: 'takeOff', gain: [I, S], module: 'c3' },
  { id: 'probe-a', name: 'Launch Probes', kind: 'probe', gain: [I, S], module: 'c3' },
  { id: 'probe-b', name: 'Launch Probes', kind: 'probe', gain: [I, I], module: 'c3' },
  { id: 'artillery-a', name: 'Artillery', kind: 'monument', monument: 'rssMars', gain: [I, M], cost: [S, S, S], module: 'gallax' },
  { id: 'artillery-b', name: 'Artillery', kind: 'monument', monument: 'rssMars', gain: [M, M], cost: [I, I, S], module: 'gallax' },
  { id: 'conquest-g1', name: 'Conquest (Gallax)', kind: 'conquest', gain: [I, M], module: 'gallax' },
  { id: 'conquest-g2', name: 'Conquest (Gallax)', kind: 'conquest', gain: [I, M], module: 'gallax' },
  { id: 'edict', name: 'Edict of Kallax Calla', kind: 'edict', gain: [I, I, S, S], module: 'kallax' },
];

export const ALL_CARDS: CardDef[] = [...BASE_CARDS, ...EXTRA_CARDS];

export function cardById(id: string): CardDef | undefined {
  return ALL_CARDS.find((c) => c.id === id);
}
