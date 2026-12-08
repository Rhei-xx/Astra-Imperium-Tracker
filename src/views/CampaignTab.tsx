import { useState } from 'react';
import { LEADERS, OUTCOME_LABEL, TRUSK_TRACK, leaderDef } from '../data/game';
import { CAMPAIGNS, scenarioById, scenarioTitle } from '../data/scenarios';
import { nextStep, newCampaignRun, recordScenario, reputation, undoLastPlay, type CampaignRun } from '../rules/campaign';
import type { CampaignNo, Difficulty, LeaderId } from '../rules/types';
import { useStore, type Tab } from '../store/store';
import { Panel, Seg, Sheet, Stepper, fmtDate } from '../components/ui';

export function CampaignTab({ go }: { go: (t: Tab) => void }) {
  const campaigns = useStore((s) => s.campaigns);
  const upsert = useStore((s) => s.upsertCampaign);
  const activeGame = useStore((s) => s.activeGame);
  const [creating, setCreating] = useState(false);
  const active = campaigns.filter((c) => c.status === 'active');
  const finished = campaigns.filter((c) => c.status === 'finished');

  return (
    <div>
      <div className="hero">
        <h1>Campaigns</h1>
        <div className="laurel-line" />
        <p>Follow each campaign's branching scenarios, or play all five in order as an Epic Campaign and track your Reputation.</p>
      </div>

      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn primary" onClick={() => setCreating(true)}>
          + New campaign
        </button>
      </div>

      {active.length === 0 && finished.length === 0 ? (
        <Panel>
          <p className="muted center" style={{ margin: 0 }}>
            No campaigns yet. Start one, then play its scenarios from the Game tab, or just record results here.
          </p>
        </Panel>
      ) : null}

      {active.map((r) => (
        <RunCard key={r.id} run={r} onPlay={() => go('game')} gameInProgress={!!activeGame} />
      ))}

      {finished.length ? (
        <>
          <h2 className="gold" style={{ fontSize: 16, margin: '28px 0 0' }}>
            Finished
          </h2>
          {finished.map((r) => (
            <RunCard key={r.id} run={r} onPlay={() => go('game')} gameInProgress={!!activeGame} />
          ))}
        </>
      ) : null}

      {creating ? (
        <NewCampaignSheet
          onClose={() => setCreating(false)}
          onCreate={(run) => {
            upsert(run);
            setCreating(false);
          }}
        />
      ) : null}
    </div>
  );
}

function NewCampaignSheet({ onClose, onCreate }: { onClose: () => void; onCreate: (r: CampaignRun) => void }) {
  const [kind, setKind] = useState<'single' | 'epic'>('single');
  const [campaign, setCampaign] = useState<CampaignNo>(1);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [leader, setLeader] = useState<LeaderId>('none');
  return (
    <Sheet title="New campaign" onClose={onClose}>
      <div className="stack">
        <Seg
          value={kind}
          onChange={setKind}
          options={[
            { v: 'single', label: 'Single campaign' },
            { v: 'epic', label: 'Epic (all 5 in order)' },
          ]}
        />
        {kind === 'single' ? (
          <label className="field">
            <span>Campaign</span>
            <select value={campaign} onChange={(e) => setCampaign(Number(e.target.value) as CampaignNo)}>
              {([1, 2, 3, 4, 5] as CampaignNo[]).map((c) => (
                <option key={c} value={c}>
                  {c}. {CAMPAIGNS[c].name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            Reputation starts at 0 and changes after the final scenario of each campaign: +4 / +2 / +1 for victories, −1 / −2 / −3 for defeats.
          </p>
        )}
        <div>
          <div className="small muted">Difficulty (applies to the whole campaign)</div>
          <Seg
            value={difficulty}
            onChange={setDifficulty}
            options={[
              { v: 'easy', label: 'Easy' },
              { v: 'normal', label: 'Normal' },
              { v: 'hard', label: 'Hard' },
            ]}
          />
        </div>
        <label className="field">
          <span>Leader (optional default for each game)</span>
          <select value={leader} onChange={(e) => setLeader(e.target.value as LeaderId)}>
            {LEADERS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn primary big block" onClick={() => onCreate(newCampaignRun(kind, campaign, difficulty, leader))}>
          Start campaign
        </button>
      </div>
    </Sheet>
  );
}

function RunCard({ run, onPlay, gameInProgress }: { run: CampaignRun; onPlay: () => void; gameInProgress: boolean }) {
  const upsert = useStore((s) => s.upsertCampaign);
  const del = useStore((s) => s.deleteCampaign);
  const [recording, setRecording] = useState(false);
  const sc = scenarioById(run.currentScenario ?? undefined);
  const rep = reputation(run);
  const currentPlays = run.plays.filter((p) => p.campaign === run.campaign);

  return (
    <Panel
      title={
        <>
          {run.kind === 'epic' ? 'Epic campaign' : `Campaign ${run.campaign}`} · {run.difficulty}
        </>
      }
      gold={run.status === 'active'}
    >
      <div className="row between">
        <div>
          <h3 style={{ fontSize: 18 }}>
            {run.kind === 'epic' && run.status === 'active' ? `Campaign ${run.campaign}: ` : ''}
            {CAMPAIGNS[run.campaign].name}
          </h3>
          <div className="tiny muted">
            Started {fmtDate(run.createdAt)}
            {run.leader !== 'none' ? ` · Leader: ${leaderDef(run.leader).name}` : ''}
          </div>
        </div>
        {run.kind === 'epic' || run.results.length ? (
          <div className="pill">
            <span>Reputation</span>
            <b className={rep >= 0 ? 'ok' : 'danger'}>
              {rep > 0 ? '+' : ''}
              {rep}
            </b>
          </div>
        ) : null}
      </div>

      <div className="timeline">
        {currentPlays.map((p) => {
          const s = scenarioById(p.scenarioId)!;
          const lvl = s.campaign === 3 ? ['', ' · Low', ' · Mid', ' · High'][p.level ?? 0] : s.campaign === 4 ? ['', ' · Low', ' · High'][p.level ?? 0] : '';
          return (
            <span key={p.id} className={`step ${p.won ? 'win' : 'loss'}`} title={p.note}>
              {s.label} {s.name} · {p.vp} VP{lvl}
            </span>
          );
        })}
        {sc ? <span className="step now">{scenarioTitle(sc)} ▸</span> : null}
      </div>

      {run.campaign === 4 && run.status === 'active' ? (
        <div style={{ marginTop: 10 }}>
          <div className="tiny muted">Trusk Cooperation track</div>
          <div className="trusk">
            {TRUSK_TRACK.map((v, i) => (
              <i key={i} className={i === run.trusk ? 'on' : ''}>
                {v}
              </i>
            ))}
          </div>
        </div>
      ) : null}

      {run.campaign === 3 && Object.keys(run.c3Earned).length && run.status === 'active' ? (
        <div className="note small" style={{ marginTop: 10 }}>
          <b>Earned effects:</b>
          <ul className="plain">
            {Object.entries(run.c3Earned).map(([id, lvl]) => (
              <li key={id}>
                {scenarioById(id)!.label}: {scenarioById(id)!.c3Levels![lvl - 1]}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {run.results.length ? (
        <table className="breakdown" style={{ marginTop: 12 }}>
          <tbody>
            {run.results.map((r, i) => (
              <tr key={i}>
                <td>
                  Campaign {r.campaign}: {CAMPAIGNS[r.campaign].name}
                  <div className="tiny muted">{OUTCOME_LABEL[r.outcome]}</div>
                </td>
                <td className={r.rep >= 0 ? 'ok' : 'danger'}>
                  {r.rep > 0 ? '+' : ''}
                  {r.rep}
                </td>
              </tr>
            ))}
            {run.kind === 'epic' ? (
              <tr className="total">
                <td>Reputation</td>
                <td>{rep}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      ) : null}

      {sc ? (
        <div className="small" style={{ marginTop: 10 }}>
          <b className="gold">{scenarioTitle(sc)}</b> · goal {sc.goals[run.difficulty].join(' / ')} VP
          <ul className="plain">
            {sc.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="row" style={{ marginTop: 10 }}>
        {run.status === 'active' ? (
          <>
            <button className="btn cyan" onClick={onPlay}>
              {gameInProgress ? 'Go to game' : 'Play next scenario'}
            </button>
            <button className="btn" onClick={() => setRecording(true)}>
              Record a result
            </button>
          </>
        ) : null}
        {run.plays.length ? (
          <button className="btn ghost small" onClick={() => confirm('Undo the last recorded scenario?') && upsert(undoLastPlay(run))}>
            Undo last
          </button>
        ) : null}
        <button className="btn danger small" onClick={() => confirm('Delete this campaign record? This cannot be undone.') && del(run.id)}>
          Delete
        </button>
      </div>

      {recording && sc ? (
        <RecordSheet
          run={run}
          onClose={() => setRecording(false)}
          onSave={(r) => {
            upsert(r);
            setRecording(false);
          }}
        />
      ) : null}
    </Panel>
  );
}

function RecordSheet({ run, onClose, onSave }: { run: CampaignRun; onClose: () => void; onSave: (r: CampaignRun) => void }) {
  const sc = scenarioById(run.currentScenario ?? undefined)!;
  const goals = sc.goals[run.difficulty];
  const [vp, setVp] = useState(goals[0]);
  const [req, setReq] = useState(true);
  const [note, setNote] = useState('');
  const c3 = sc.campaign === 3;
  const c4 = sc.campaign === 4;
  const level = c3 && goals.length === 3 ? (vp >= goals[2] ? 3 : vp >= goals[1] ? 2 : vp >= goals[0] ? 1 : 0) : c4 ? (vp >= goals[1] ? 2 : vp >= goals[0] ? 1 : 0) : undefined;
  const won = c4 ? true : req && vp >= goals[0];
  const step = nextStep(run, { vp, won, level });
  return (
    <Sheet title={`Record: ${scenarioTitle(sc)}`} onClose={onClose}>
      <div className="stack">
        <div className="stat-row">
          <span>Final VP</span>
          <Stepper value={vp} min={-30} max={80} onChange={setVp} />
        </div>
        <div className="small muted">
          Goal ({run.difficulty}): {goals.join(' / ')}
        </div>
        {!c4 ? (
          <label className="row small">
            <input type="checkbox" checked={req} onChange={(e) => setReq(e.target.checked)} /> Every other win condition was met (take-offs, locations, cubes…)
          </label>
        ) : null}
        <div className={`note ${won ? 'cyan' : 'danger'} small`}>
          {c4 ? `Trusk track +${level}` : won ? 'Victory' : 'Defeat'}
          {c3 && level ? ` · ${['', 'Low', 'Middle', 'High'][level]} VP` : ''}
          {step.scenario ? ` → next: ${scenarioTitle(scenarioById(step.scenario)!)}` : ''}
          {step.outcome ? ` → campaign ends: ${OUTCOME_LABEL[step.outcome]} (${step.rep! > 0 ? '+' : ''}${step.rep} Reputation)` : ''}
        </div>
        <label className="field">
          <span>Note</span>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button className="btn primary big block" onClick={() => onSave(recordScenario(run, { vp, won, level, note: note || undefined }))}>
          Save result
        </button>
      </div>
    </Sheet>
  );
}

