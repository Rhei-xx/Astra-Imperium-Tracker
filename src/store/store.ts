import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CampaignRun } from '../rules/campaign';
import type { ScoreLine } from '../rules/scoring';
import type { Difficulty, GameState, InvaderId, LeaderId, MonumentId, MonumentVariant } from '../rules/types';

export interface HistoryEntry {
  id: string;
  date: number;
  mode: 'standard' | 'campaign';
  campaignRunId?: string;
  scenarioId?: string;
  difficulty?: Difficulty;
  leader: LeaderId;
  invader: InvaderId;
  variants: Record<MonumentId, MonumentVariant>;
  vp: number;
  rank: string;
  won?: boolean;
  lost?: boolean;
  lostReason?: string;
  lines: ScoreLine[];
  notes?: string;
}

/** Everything that syncs between devices. */
export interface AppData {
  activeGame: GameState | null;
  campaigns: CampaignRun[];
  history: HistoryEntry[];
  /** Ids of deleted campaigns/history entries, so a merge doesn't bring them back. */
  tombstones: string[];
}

export type Tab = 'game' | 'campaign' | 'history' | 'settings';

interface StoreState extends AppData {
  undo: GameState[];
  /** Bumped on every data change; used by sync to know there is something to push. */
  changeCounter: number;
  setGame: (next: GameState | null, opts?: { undoable?: boolean }) => void;
  undoGame: () => void;
  upsertCampaign: (run: CampaignRun) => void;
  deleteCampaign: (id: string) => void;
  addHistory: (h: HistoryEntry) => void;
  updateHistory: (h: HistoryEntry) => void;
  deleteHistory: (id: string) => void;
  replaceData: (data: AppData, opts?: { silent?: boolean }) => void;
}

const UNDO_LIMIT = 40;

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      activeGame: null,
      campaigns: [],
      history: [],
      tombstones: [],
      undo: [],
      changeCounter: 0,
      setGame: (next, opts) => {
        const prev = get().activeGame;
        const undoable = opts?.undoable !== false && prev && next && prev.id === next.id;
        set({
          activeGame: next ? { ...next, updatedAt: Date.now() } : null,
          undo: undoable ? [...get().undo, prev!].slice(-UNDO_LIMIT) : next && prev?.id === next.id ? get().undo : [],
          changeCounter: get().changeCounter + 1,
        });
      },
      undoGame: () => {
        const stack = get().undo;
        if (!stack.length) return;
        const prev = stack[stack.length - 1];
        set({ activeGame: { ...prev, updatedAt: Date.now() }, undo: stack.slice(0, -1), changeCounter: get().changeCounter + 1 });
      },
      upsertCampaign: (run) => {
        const list = get().campaigns.filter((c) => c.id !== run.id);
        set({ campaigns: [{ ...run, updatedAt: Date.now() }, ...list].sort((a, b) => b.createdAt - a.createdAt), changeCounter: get().changeCounter + 1 });
      },
      deleteCampaign: (id) =>
        set({
          campaigns: get().campaigns.filter((c) => c.id !== id),
          tombstones: [...get().tombstones, id],
          changeCounter: get().changeCounter + 1,
        }),
      addHistory: (h) => set({ history: [h, ...get().history.filter((x) => x.id !== h.id)], changeCounter: get().changeCounter + 1 }),
      updateHistory: (h) => set({ history: get().history.map((x) => (x.id === h.id ? h : x)), changeCounter: get().changeCounter + 1 }),
      deleteHistory: (id) =>
        set({
          history: get().history.filter((x) => x.id !== id),
          tombstones: [...get().tombstones, id],
          changeCounter: get().changeCounter + 1,
        }),
      replaceData: (data, opts) => {
        const keepUndo = data.activeGame && get().activeGame?.id === data.activeGame.id;
        set({
          activeGame: data.activeGame,
          campaigns: data.campaigns,
          history: data.history,
          tombstones: data.tombstones ?? [],
          undo: keepUndo ? get().undo : [],
          changeCounter: opts?.silent ? get().changeCounter : get().changeCounter + 1,
        });
      },
    }),
    {
      name: 'astra-tracker-data-v1',
      version: 1,
      partialize: (s) => ({
        activeGame: s.activeGame,
        campaigns: s.campaigns,
        history: s.history,
        tombstones: s.tombstones,
        undo: s.undo.slice(-15),
        changeCounter: s.changeCounter,
      }),
    },
  ),
);

export function getAppData(): AppData {
  const s = useStore.getState();
  return { activeGame: s.activeGame, campaigns: s.campaigns, history: s.history, tombstones: s.tombstones };
}
