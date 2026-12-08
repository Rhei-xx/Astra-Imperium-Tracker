import { MONUMENTS, monumentName, rankFor, structureDef } from '../data/game';
import { scenarioById } from '../data/scenarios';
import { scenarioMods } from './engine';
import type { GameState, MonumentId } from './types';
import { MONUMENT_IDS, RES } from './types';

export interface ScoreLine {
  label: string;
  vp: number;
  detail?: string;
}

export interface Check {
  ok: boolean;
  text: string;
}

export interface ScoreResult {
  lines: ScoreLine[];
  total: number;
  rank: string;
  checks: Check[];
  /** Campaign scenarios: the VP goals for the chosen difficulty. */
  goals?: number[];
  /** All extra win conditions met and not lost. */
  conditionsMet: boolean;
  /** Campaign 1/2/5: won. Campaign 3: reached at least Low VP. Campaign 4: always continues. */
  won?: boolean;
  /** Campaign 3: 0 none, 1 low, 2 middle, 3 high. Campaign 4: 0 none, 1 low, 2 high. */
  level?: number;
  khemexVP?: number;
}

function isComplete(game: GameState, m: MonumentId) {
  return game.monuments[m] >= 2;
}

function structureVP(game: GameState): number {
  const bonus = scenarioMods(game).structureBonus ?? 0;
  return game.structures.reduce((n, s) => n + structureDef(s).vp + bonus, 0);
}

/** Base VP of one completed Monument according to its variant. */
export function monumentBaseVP(game: GameState, m: MonumentId): { vp: number; detail: string } {
  const v = game.setup.variants[m];
  const built = game.structures.length;
  switch (m) {
    case 'novastage':
      return { vp: v === 'v2' ? 3 : v === 'v1' ? 0 : 2, detail: '' };
    case 'quantum': {
      const r = game.resources;
      if (v === 'v1') {
        const best = Math.max(...RES.map((x) => Math.floor(r[x] / 3)));
        return { vp: best, detail: 'sets of 3 of your best Resource' };
      }
      if (v === 'v2') {
        const zeros = RES.filter((x) => r[x] === 0).length;
        return { vp: 3 * zeros, detail: `${zeros} Resource(s) at 0` };
      }
      const least = Math.min(r.industry, r.science, r.military);
      return { vp: least, detail: 'your lowest Resource' };
    }
    case 'orbitUrbis':
      if (v === 'v1') return { vp: Math.max(0, 5 - built), detail: `5 − ${built} Structures` };
      if (v === 'v2') return { vp: 1 + structureVP(game), detail: '1 + Structure VP again' };
      return { vp: built, detail: `${built} Structures` };
    case 'datavault': {
      if (v === 'v1') {
        const cubes = MONUMENT_IDS.reduce((n, x) => n + game.monuments[x], 0);
        return { vp: 2 * Math.floor(cubes / 3), detail: `${cubes} cubes on Monuments` };
      }
      if (v === 'v2') {
        const me = MONUMENTS.find((x) => x.id === 'datavault')!;
        const adj = MONUMENTS.filter(
          (x) => x.id !== 'datavault' && Math.abs(x.row - me.row) + Math.abs(x.col - me.col) === 1 && isComplete(game, x.id),
        ).length;
        return { vp: 2 * adj, detail: `${adj} adjacent completed` };
      }
      return { vp: 4, detail: '' };
    }
    case 'fluxway':
      if (v === 'v1') return { vp: game.locations === 1 ? 4 : 0, detail: game.locations === 1 ? 'Rome only' : 'needs Rome as only location' };
      if (v === 'v2') return { vp: 3, detail: '' };
      if (v === 'c3') return { vp: game.c3?.probes ?? 0, detail: 'landed probes' };
      return { vp: game.locations, detail: `${game.locations} locations` };
    case 'rssMars':
      if (v === 'v1') return { vp: 3, detail: '' };
      if (v === 'v2' || v === 'artillery') return { vp: 0, detail: '' };
      return { vp: 2, detail: '' };
  }
}

export function scoreGame(game: GameState): ScoreResult {
  const mods = scenarioMods(game);
  const sc = scenarioById(game.setup.scenarioId);
  const lines: ScoreLine[] = [];
  const checks: Check[] = [];
  const campaign = game.setup.mode === 'campaign' ? game.setup.campaign : undefined;

  // Locations
  const locVP = mods.locationVP ?? (campaign === 4 ? 2 : 1);
  if (game.setup.invader === 'gallax') {
    const fort = Math.min(game.inv?.fortified ?? 0, game.locations);
    const plain = game.locations - fort;
    lines.push({ label: 'Locations', vp: plain * locVP + fort * 3, detail: `${plain} × ${locVP} + ${fort} fortified × 3` });
  } else {
    lines.push({ label: 'Locations', vp: game.locations * locVP, detail: `${game.locations} × ${locVP}` });
  }
  if (game.setup.leader === 'starjan') lines.push({ label: 'Starjan: Expansionism', vp: game.locations, detail: '+1 per location' });

  // Structures
  if (game.structures.length) {
    const sv = structureVP(game);
    lines.push({ label: 'Structures', vp: sv, detail: game.structures.map((s) => structureDef(s).name).join(', ') });
  }

  // Monuments
  const perMonumentBonus =
    (mods.monumentBonus ?? 0) +
    (game.setup.leader === 'voidspasian' ? 1 : 0) +
    (game.setup.c3Mission4?.monumentBonus ? 1 : 0) +
    (game.setup.invader === 'khemex' && game.inv?.khemexActive[5] ? 2 : 0);
  const monVP: { id: MonumentId; vp: number; detail: string }[] = [];
  for (const m of MONUMENT_IDS) {
    const name = monumentName(m, game.setup.variants[m]);
    if (isComplete(game, m)) {
      const base = monumentBaseVP(game, m);
      let vp = base.vp + perMonumentBonus;
      let detail = base.detail;
      if (perMonumentBonus) detail = `${detail ? detail + ', ' : ''}${perMonumentBonus > 0 ? '+' : ''}${perMonumentBonus} bonus`;
      if (mods.monumentsHalf) {
        vp = Math.ceil(vp / 2);
        detail += `${detail ? ', ' : ''}halved`;
      }
      monVP.push({ id: m, vp, detail: `${name}${detail ? ` (${detail})` : ''}` });
    } else if (game.monuments[m] === 1 && game.setup.leader === 'calculigula') {
      monVP.push({ id: m, vp: 2, detail: `${name} (1 cube, Ludicrous Ideas)` });
    }
  }
  // Khemex D / Desperation: one Monument scores nothing / negative. The player picks; default to the lowest.
  const completed = monVP.filter((x) => isComplete(game, x.id));
  const lowest = [...completed].sort((a, b) => a.vp - b.vp)[0];
  if (game.setup.invader === 'khemex' && game.inv?.khemexActive[3] && lowest) {
    lowest.vp = 0;
    lowest.detail += ': no VP (Khemex D)';
  }
  if (mods.desperation && completed.length) {
    const pick = completed.find((x) => x.id === game.desperationPick) ?? lowest;
    if (pick) {
      pick.vp = -pick.vp;
      pick.detail += ': subtracted (Desperation)';
    }
  }
  for (const x of monVP) lines.push({ label: 'Monument', vp: x.vp, detail: x.detail });

  if (mods.incompleteMonumentPenalty) {
    const inc = MONUMENT_IDS.filter((m) => !isComplete(game, m)).length;
    if (inc) lines.push({ label: 'Incomplete Monuments', vp: -mods.incompleteMonumentPenalty * inc, detail: `${inc} × −${mods.incompleteMonumentPenalty}` });
  }

  // Scenario card cubes
  if (mods.cardCubes === 'perCube1' && game.scenarioCubes) lines.push({ label: 'Scenario card cubes', vp: game.scenarioCubes, detail: '1 VP each' });
  if (mods.cardCubes === 'ludem') {
    const vp = game.scenarioCubes === 0 ? -2 : game.scenarioCubes >= 2 ? 2 : 0;
    lines.push({ label: 'Ludem et Circenses', vp, detail: `${game.scenarioCubes} cube(s)` });
  }
  if (mods.cardCubes === 'corruption') checks.push({ ok: game.scenarioCubes >= 3, text: `Corruption: at least 3 cubes on the card (${game.scenarioCubes})` });

  if (mods.repelVP && game.repelledByMilitary) {
    const all = game.repelledByMilitary >= 3 ? 1 : 0;
    lines.push({ label: 'Invasions repelled', vp: game.repelledByMilitary + all, detail: `${game.repelledByMilitary} repelled${all ? ' + all bonus' : ''}` });
  }

  // Campaign 3
  if (game.c3 && campaign === 3) {
    let probeVP = mods.probeVP ?? 1;
    if (game.setup.c3Mission4?.probes2VP && game.setup.scenarioId === 'III.IV-arrival') probeVP = 2;
    if (game.c3.probes) lines.push({ label: 'Landed probes', vp: game.c3.probes * probeVP, detail: `${game.c3.probes} × ${probeVP}` });
    if (game.c3.planetVP) lines.push({ label: 'Final planet', vp: game.c3.planetVP });
    if (mods.minTakeOffs) checks.push({ ok: game.c3.takeOffs >= mods.minTakeOffs, text: `Take off at least ${mods.minTakeOffs} time(s) (${game.c3.takeOffs})` });
    if (mods.mustReachConstantius) checks.push({ ok: game.c3.planet >= 7, text: 'Take off to Constantius' });
  }

  // Campaign 4
  if (game.c4 && campaign === 4 && game.c4.lockedDeck) {
    lines.push({ label: 'Lock Deck', vp: -game.c4.lockedDeck, detail: `${game.c4.lockedDeck} card(s) still locked` });
  }

  // Leaders
  if (game.setup.leader === 'kallax') lines.push({ label: 'Kallax Calla: Cruel Leader', vp: -2 });

  // Invaders
  const inv = game.inv;
  if (game.setup.invader === 'gallax' && inv) {
    if (inv.legions) lines.push({ label: 'Legions', vp: 2 * inv.legions, detail: `${inv.legions} × 2` });
    const hv = mods.hordeVP ?? -1;
    if (inv.hordes) lines.push({ label: 'Hordes', vp: hv * inv.hordes, detail: `${inv.hordes} × ${hv}` });
  }
  if (game.setup.invader === 'alpsbreaker' && inv) checks.push({ ok: inv.strikePoints >= 3, text: `Complete all 3 Strike Points (${inv.strikePoints}/3)` });
  if (game.setup.invader === 'nordhelm' && inv) checks.push({ ok: inv.rescued >= 4, text: `Rescue all 4 captured cards (${inv.rescued}/4)` });
  if (game.setup.invader === 'aegis' && inv)
    checks.push({ ok: inv.romanDominance > inv.hellenDominance, text: `Rome's Dominance beats the Hellenarchy (${inv.romanDominance} vs ${inv.hellenDominance})` });

  if (game.adjustVP) lines.push({ label: 'Manual adjustment', vp: game.adjustVP });

  const total = lines.reduce((n, l) => n + l.vp, 0);

  let khemexVP: number | undefined;
  if (game.setup.invader === 'khemex' && inv) {
    const a = inv.khemexActive;
    khemexVP = 5 + (a[1] ? 2 : 0) + (a[2] ? 7 : 0) + (a[3] ? 2 : 0) + (a[4] ? 2 : 0) + (a[5] ? 2 * game.locations : 0);
    checks.push({ ok: total > khemexVP, text: `Outscore Khemex Prime (${total} vs ${khemexVP})` });
  }
  if (mods.minLocationsToWin) checks.push({ ok: game.locations >= mods.minLocationsToWin, text: `Control at least ${mods.minLocationsToWin} locations (${game.locations})` });
  if (game.phase === 'lost') checks.push({ ok: false, text: game.lostReason ?? 'Game lost' });

  const conditionsMet = checks.every((c) => c.ok);
  const result: ScoreResult = { lines, total, rank: rankFor(total).name, checks, conditionsMet, khemexVP };

  if (sc && game.setup.difficulty) {
    const goals = sc.goals[game.setup.difficulty];
    result.goals = goals;
    if (campaign === 3 && goals.length === 3) {
      const level = total >= goals[2] ? 3 : total >= goals[1] ? 2 : total >= goals[0] ? 1 : 0;
      result.level = conditionsMet ? level : 0;
      result.won = conditionsMet && level > 0;
    } else if (campaign === 4 && goals.length === 2) {
      result.level = total >= goals[1] ? 2 : total >= goals[0] ? 1 : 0;
      result.won = result.level > 0;
    } else {
      result.won = conditionsMet && total >= goals[0];
    }
  }
  return result;
}
