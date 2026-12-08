export type Res = 'industry' | 'science' | 'military';
export const RES: Res[] = ['industry', 'science', 'military'];
export type Resources = Record<Res, number>;
export type Cost = Partial<Record<Res, number>>;

export type MonumentId = 'novastage' | 'quantum' | 'orbitUrbis' | 'datavault' | 'fluxway' | 'rssMars';
export const MONUMENT_IDS: MonumentId[] = ['novastage', 'quantum', 'orbitUrbis', 'datavault', 'fluxway', 'rssMars'];
/** 'c3' is the Campaign 3 Orbital Fluxway tile; 'artillery' replaces RSS Mars 1 vs the Gallax Hordes. */
export type MonumentVariant = 'basic' | 'v1' | 'v2' | 'c3' | 'artillery';

export type StructureId = 'training' | 'research' | 'solar' | 'holo' | 'mining';
export const STRUCTURE_IDS: StructureId[] = ['training', 'research', 'solar', 'holo', 'mining'];

export type LeaderId = 'none' | 'calculigula' | 'commodorus' | 'starjan' | 'kallax' | 'voidspasian' | 'cyberius';
export type InvaderId = 'standard' | 'khemex' | 'dawnward' | 'alpsbreaker' | 'aegis' | 'nordhelm' | 'gallax';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type CampaignNo = 1 | 2 | 3 | 4 | 5;

export type Outcome =
  | 'overwhelmingVictory'
  | 'victory'
  | 'narrowVictory'
  | 'narrowDefeat'
  | 'defeat'
  | 'overwhelmingDefeat';

export interface LogEntry {
  t: number;
  round: number;
  text: string;
}

export interface C3State {
  /** 0 = Roma Burning, 1-6 = the six planets in order, 7 = Constantius. */
  planet: number;
  takeOffs: number;
  probes: number;
  /** VP printed next to the planet the ship currently sits on. */
  planetVP: number;
}

export interface C4State {
  lockedDeck: number;
  /** Which of the 8 tribe tiles are active (a control cube on the linked space). */
  tribes: boolean[];
}

export interface InvaderState {
  /** Dawnward Crown: total Gain icons on active peace agreements (X = 2 x this). */
  peaceGainIcons: number;
  peaceAgreements: number;
  /** Alpsbreaker Armada strike points completed (0-3). */
  strikePoints: number;
  /** Nordhelm Ascendancy captured cards rescued (0-4). */
  rescued: number;
  /** Aegis Hellenarchy dominance totals. */
  romanDominance: number;
  hellenDominance: number;
  /** Khemex Prime: which location effects A-F are active (Khemex controls them). */
  khemexActive: boolean[];
  /** Gallax Hordes counters. */
  hordes: number;
  legions: number;
  fortified: number;
}

export interface GameSetup {
  mode: 'standard' | 'campaign';
  campaignRunId?: string;
  campaign?: CampaignNo;
  scenarioId?: string;
  difficulty?: Difficulty;
  variants: Record<MonumentId, MonumentVariant>;
  leader: LeaderId;
  invader: InvaderId;
  resourceCap: number;
  rounds: number;
  /** Campaign 3 carry-over flags that change scoring in the final mission. */
  c3Mission4?: { monumentBonus?: boolean; probes2VP?: boolean };
}

export type Phase = 'playing' | 'roundEnd' | 'scoring' | 'lost';

export interface GameState {
  id: string;
  createdAt: number;
  updatedAt: number;
  setup: GameSetup;
  phase: Phase;
  round: number;
  turn: number;
  deckTotal: number;
  deckRemaining: number;
  resources: Resources;
  /** Controlled locations, including Rome. */
  locations: number;
  monuments: Record<MonumentId, number>;
  structures: StructureId[];
  /** Cubes on the active scenario card (some scenarios use them). */
  scenarioCubes: number;
  /** Invasions repelled by paying Military (for I.III Emperor). */
  repelledByMilitary: number;
  invasionsFaced: number;
  c3?: C3State;
  c4?: C4State;
  inv?: InvaderState;
  /** For V.III Desperation: monument whose VP is subtracted (auto-picked if unset). */
  desperationPick?: MonumentId;
  /** Manual VP adjustment for anything the tracker doesn't model. */
  adjustVP: number;
  lostReason?: string;
  notes: string;
  log: LogEntry[];
}
