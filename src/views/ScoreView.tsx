import { useState } from 'react';
import { OUTCOME_LABEL, RANKS, monumentName } from '../data/game';
import { CAMPAIGNS, scenarioById, scenarioTitle } from '../data/scenarios';
import { nextStep, recordScenario } from '../rules/campaign';
import { scenarioMods } from '../rules/engine';
import { scoreGame } from '../rules/scoring';
import type { GameState, MonumentId } from '../rules/types';
import { MONUMENT_IDS } from '../rules/types';
import { useStore } from '../store/store';
import { VPIcon } from '../components/Icons';
import { Panel, Seg, Stepper } from '../components/ui';
import { GoalBar } from './Board';

export function ScoreView({ game, update, onBack, onSaved }: { game: GameState; update: (g: GameState) => void; onBack: () => void; onSaved: (to: 'campaign' | 'history') => void }) {
  const score = scoreGame(game);
  const sc = scenarioById(game.setup.scenarioId);
  const campaigns = useStore((s) => s.campaigns);
  const upsertCampaign = useStore((s) => s.upsertCampaign);
  const addHistory = useStore((s) => s.addHistory);
  const setGame = useStore((s) => s.setGame);
  const run = campaigns.find((c) => c.id === game.setup.campaignRunId);
  const mods = scenarioMods(game);
  const lost = game.phase === 'lost';

  const [won, setWon] = useState<boolean>(lost ? false : (score.won ?? score.conditionsMet));
  const [level, setLevel] = useState<number>(lost ? 0 : (score.level ?? 0));
  const [notes, setNotes] = useState(game.notes);
  const rankColor = RANKS.find((r) => r.name === score.rank)?.color;

  const c3 = sc?.campaign === 3;
  const c4 = sc?.campaign === 4;
  const effectiveWon = c4 ? true : c3 ? won && (sc!.stage === 4 || level > 0) : won;
  const preview = run && run.currentScenario === sc?.id ? nextStep(run, { vp: score.total, won: effectiveWon, level }) : null;

  function save() {
    const id = game.id;
    addHistory({
      id,
      date: Date.now(),
      mode: game.setup.mode,
      campaignRunId: game.setup.campaignRunId,
      scenarioId: game.setup.scenarioId,
      difficulty: game.setup.difficulty,
      leader: game.setup.leader,
      invader: game.setup.invader,
      variants: game.setup.variants,
      vp: score.total,
      rank: score.rank,
      won: game.setup.mode === 'campaign' ? effectiveWon : lost ? false : undefined,
      lost,
      lostReason: game.lostReason,
      lines: score.lines,
      notes,
    });
    if (run && run.currentScenario === sc?.id) {
      upsertCampaign(recordScenario(run, { vp: score.total, won: effectiveWon, level, gameId: id }));
    }
    setGame(null);
    onSaved(run ? 'campaign' : 'history');
  }

  return (
    <div>
      <div className="hero">
        <h1>{lost ? 'Defeat' : 'Final Score'}</h1>
        <div className="laurel-line" />
        {sc ? (
          <p>
            Campaign {sc.campaign}: {CAMPAIGNS[sc.campaign].name} · {scenarioTitle(sc)} · {game.setup.difficulty}
          </p>
        ) : (
          <p>Standard game</p>
        )}
      </div>

      <div className="grid board">
        <div className="col">
          <Panel title="Veneration Points" gold>
            <div className="vp-big" style={{ justifyContent: 'center' }}>
              <div className="num" style={{ fontSize: 72 }}>
                <VPIcon />
                {score.total}
              </div>
            </div>
            <div className="center" style={{ marginTop: 6 }}>
              <div className="tiny muted">Emperor rank</div>
              <div className="rank" style={{ fontSize: 26, color: rankColor }}>
                {score.rank}
              </div>
            </div>
            {lost ? <div className="note danger" style={{ marginTop: 12 }}>{game.lostReason}</div> : null}
            {score.goals ? <GoalBar total={score.total} goals={score.goals} /> : null}
            {score.checks.length ? (
              <ul className="checks small">
                {score.checks.map((c) => (
                  <li key={c.text} className={c.ok ? 'ok' : 'danger'}>
                    {c.ok ? '✓' : '✗'} {c.text}
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>

          <Panel title="Rank table">
            <table className="breakdown">
              <tbody>
                {[...RANKS].reverse().map((r, i, arr) => {
                  const next = arr[i + 1];
                  const range = r.min === -Infinity ? `≤${next.min - 1}` : next ? `${r.min}–${next.min - 1}` : `${r.min}+`;
                  return (
                    <tr key={r.name} style={{ opacity: r.name === score.rank ? 1 : 0.55 }}>
                      <td style={{ color: r.color, fontFamily: 'var(--head)' }}>{r.name}</td>
                      <td>{range} VP</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        </div>

        <div className="col">
          <Panel title="Breakdown">
            <table className="breakdown">
              <tbody>
                {score.lines.map((l, i) => (
                  <tr key={i}>
                    <td>
                      {l.label}
                      {l.detail ? <div className="tiny muted">{l.detail}</div> : null}
                    </td>
                    <td>{l.vp > 0 ? `+${l.vp}` : l.vp}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Total</td>
                  <td>{score.total}</td>
                </tr>
              </tbody>
            </table>
            {mods.desperation ? (
              <label className="field" style={{ marginTop: 10 }}>
                <span>Desperation: Monument to subtract</span>
                <select value={game.desperationPick ?? ''} onChange={(e) => update({ ...game, desperationPick: (e.target.value || undefined) as MonumentId | undefined })}>
                  <option value="">Lowest-scoring (automatic)</option>
                  {MONUMENT_IDS.filter((m) => game.monuments[m] >= 2).map((m) => (
                    <option key={m} value={m}>
                      {monumentName(m, game.setup.variants[m])}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <div className="stat-row" style={{ marginTop: 6 }}>
              <span>Manual adjustment</span>
              <Stepper value={game.adjustVP} min={-50} onChange={(v) => update({ ...game, adjustVP: v })} />
            </div>
          </Panel>
        </div>

        <div className="col">
          {sc && run ? (
            <Panel title="Scenario result" gold>
              {c3 && sc.stage < 4 ? (
                <>
                  <div className="small">VP level reached (Low is the minimum to continue):</div>
                  <Seg value={level} onChange={setLevel} options={[0, 1, 2, 3].map((v) => ({ v, label: ['None', 'Low', 'Middle', 'High'][v] }))} />
                  <label className="row small" style={{ marginTop: 8 }}>
                    <input type="checkbox" checked={won} onChange={(e) => setWon(e.target.checked)} /> Scenario requirements met
                  </label>
                  {level > 0 && sc.c3Levels ? <div className="note small" style={{ marginTop: 8 }}>Unlocks: {sc.c3Levels[level - 1]}</div> : null}
                </>
              ) : c4 ? (
                <>
                  <div className="small">VP level reached (moves the Trusk Cooperation track):</div>
                  <Seg value={level} onChange={setLevel} options={[0, 1, 2].map((v) => ({ v, label: ['None', 'Low (+1)', 'High (+2)'][v] }))} />
                </>
              ) : (
                <Seg
                  value={won ? 'v' : 'd'}
                  onChange={(v) => setWon(v === 'v')}
                  options={[
                    { v: 'v', label: 'Victory' },
                    { v: 'd', label: 'Defeat' },
                  ]}
                />
              )}
              {preview ? (
                <div className="note cyan small" style={{ marginTop: 10 }}>
                  {preview.scenario ? (
                    <>Next: {scenarioTitle(scenarioById(preview.scenario)!)}</>
                  ) : preview.outcome ? (
                    <>
                      Campaign result: <b>{OUTCOME_LABEL[preview.outcome]}</b> ({preview.rep! > 0 ? '+' : ''}
                      {preview.rep} Reputation)
                    </>
                  ) : null}
                </div>
              ) : run.currentScenario !== sc.id ? (
                <div className="note small">This campaign has moved past this scenario, so only the history entry is saved.</div>
              ) : null}
            </Panel>
          ) : null}
          <Panel title="Notes">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Highlights, mistakes, what to try next time…" />
          </Panel>
          <div className="stack" style={{ marginTop: 16 }}>
            <button className="btn primary big block" onClick={save}>
              Save {run ? 'result' : 'to history'} & finish
            </button>
            <button className="btn ghost block" onClick={onBack}>
              ← Back to the board
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
