import { describe, expect, it } from 'vitest';
import { newCampaignRun } from '../rules/campaign';
import { defaultVariants, newGame } from '../rules/engine';
import type { GameState } from '../rules/types';
import { mergeData } from './merge';
import type { AppData, HistoryEntry } from './store';

const game = (): GameState => newGame({ mode: 'standard', variants: defaultVariants(), leader: 'none', invader: 'standard' });
const hist = (id: string): HistoryEntry => ({ id, date: 1, mode: 'standard', leader: 'none', invader: 'standard', variants: defaultVariants(), vp: 10, rank: 'Tiberius', lines: [] });
const data = (p: Partial<AppData>): AppData => ({ activeGame: null, campaigns: [], history: [], tombstones: [], ...p });
const ref = (g: GameState) => ({ id: g.id, updatedAt: g.updatedAt });

describe('mergeData', () => {
  it('unions history and campaigns, honouring deletions', () => {
    const c1 = newCampaignRun('single', 1, 'normal', 'none');
    const c2 = newCampaignRun('single', 2, 'normal', 'none');
    const out = mergeData(
      data({ history: [hist('a'), hist('b')], campaigns: [c1], tombstones: ['c'] }),
      data({ history: [hist('b'), hist('c')], campaigns: [c2] }),
      null,
    );
    expect(out.data.history.map((h) => h.id).sort()).toEqual(['a', 'b']);
    expect(out.data.campaigns).toHaveLength(2);
    expect(out.conflict).toBe(false);
  });
  it('keeps the newer campaign record', () => {
    const c = newCampaignRun('single', 1, 'normal', 'none');
    const newer = { ...c, updatedAt: c.updatedAt + 10, note: 'remote' };
    const out = mergeData(data({ campaigns: [c] }), data({ campaigns: [newer] }), null);
    expect(out.data.campaigns[0].note).toBe('remote');
  });
  it('takes whichever side changed the active game', () => {
    const base = game();
    const moved = { ...base, updatedAt: base.updatedAt + 5, round: 2 };
    expect(mergeData(data({ activeGame: base }), data({ activeGame: moved }), ref(base)).data.activeGame?.round).toBe(2);
    expect(mergeData(data({ activeGame: moved }), data({ activeGame: base }), ref(base)).data.activeGame?.round).toBe(2);
  });
  it('flags a conflict when both devices changed the game in progress', () => {
    const base = game();
    const a = { ...base, updatedAt: base.updatedAt + 5 };
    const b = { ...base, updatedAt: base.updatedAt + 9 };
    expect(mergeData(data({ activeGame: a }), data({ activeGame: b }), ref(base)).conflict).toBe(true);
  });
  it('does not resurrect a game that was finished into history', () => {
    const g = game();
    const out = mergeData(data({ activeGame: null, history: [hist(g.id)] }), data({ activeGame: g }), null);
    expect(out.data.activeGame).toBeNull();
  });
});
