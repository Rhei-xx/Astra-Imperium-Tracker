import { useMemo, useState } from 'react';
import { INVADERS, LEADERS, MONUMENTS, VARIANT_LABEL, invaderDef, leaderDef } from '../data/game';
import { CAMPAIGNS, scenarioById, scenarioTitle } from '../data/scenarios';
import { c3Carryover } from '../rules/campaign';
import { defaultVariants, newGame } from '../rules/engine';
import type { InvaderId, LeaderId, MonumentId, MonumentVariant } from '../rules/types';
import { useStore } from '../store/store';
import { Panel, Seg } from '../components/ui';

const MODULAR_C5: InvaderId[] = ['khemex', 'dawnward', 'alpsbreaker', 'aegis', 'nordhelm'];

function variantOptions(id: MonumentId, campaign?: number): MonumentVariant[] {
  const base: MonumentVariant[] = ['basic', 'v1', 'v2'];
  if (id === 'fluxway' && campaign === 3) base.push('c3');
  return base;
}

export function NewGame({ goCampaign }: { goCampaign: () => void }) {
  const campaigns = useStore((s) => s.campaigns);
  const setGame = useStore((s) => s.setGame);
  const active = campaigns.filter((c) => c.status === 'active' && c.currentScenario);
  const [mode, setMode] = useState<'standard' | 'campaign'>(active.length ? 'campaign' : 'standard');
  const [runId, setRunId] = useState(active[0]?.id ?? '');
  const run = active.find((r) => r.id === runId) ?? active[0];
  const sc = mode === 'campaign' ? scenarioById(run?.currentScenario ?? undefined) : undefined;
  const campaignNo = sc?.campaign;

  const [leader, setLeader] = useState<LeaderId>(run?.leader ?? 'none');
  const [invader, setInvader] = useState<InvaderId>('standard');
  const [variants, setVariants] = useState<Record<MonumentId, MonumentVariant>>(defaultVariants());

  const effectiveInvader: InvaderId = useMemo(() => {
    if (mode !== 'campaign' || !sc) return invader;
    if (sc.campaign === 3 || sc.campaign === 4) return 'standard';
    if (sc.campaign === 5) return sc.stage === 4 ? 'gallax' : MODULAR_C5.includes(invader) ? invader : 'khemex';
    return invader;
  }, [mode, sc, invader]);

  const carry = run && sc?.campaign === 3 ? c3Carryover(run, sc.id) : null;
  const goals = sc && run ? sc.goals[run.difficulty] : undefined;

  function randomize() {
    const v = { ...variants };
    for (const m of MONUMENTS) {
      const opts = variantOptions(m.id, campaignNo).filter((x) => x !== 'c3');
      v[m.id] = opts[Math.floor(Math.random() * opts.length)];
    }
    setVariants(v);
  }

  function start() {
    const input = {
      mode,
      campaignRunId: mode === 'campaign' ? run?.id : undefined,
      campaign: mode === 'campaign' ? sc?.campaign : undefined,
      scenarioId: mode === 'campaign' ? sc?.id : undefined,
      difficulty: mode === 'campaign' ? run?.difficulty : undefined,
      variants,
      leader,
      invader: effectiveInvader,
    } as const;
    const g = newGame(input);
    if (carry) {
      if (carry.quantumBuilt) g.monuments.quantum = 2;
      if (carry.startProbes) g.c3 = { ...g.c3!, probes: carry.startProbes };
      g.setup.c3Mission4 = { monumentBonus: carry.monumentBonus, probes2VP: carry.probes2VP };
    }
    setGame(g, { undoable: false });
  }

  const canStart = mode === 'standard' || (!!run && !!sc);

  return (
    <div>
      <div className="hero">
        <h1>New Game</h1>
        <div className="laurel-line" />
        <p>Set up your Empire. Everything on the board can be adjusted after you start.</p>
      </div>

      <Panel title="Game type" gold>
        <Seg
          value={mode}
          onChange={setMode}
          options={[
            { v: 'standard', label: 'Standard game' },
            { v: 'campaign', label: 'Campaign scenario' },
          ]}
        />
        {mode === 'campaign' && !active.length ? (
          <div className="note cyan" style={{ marginTop: 12 }}>
            No campaign in progress.{' '}
            <button className="btn small" onClick={goCampaign}>
              Start a campaign
            </button>
          </div>
        ) : null}
        {mode === 'campaign' && active.length > 1 ? (
          <label className="field" style={{ marginTop: 12 }}>
            <span>Campaign run</span>
            <select
              value={run?.id}
              onChange={(e) => {
                setRunId(e.target.value);
                const next = active.find((r) => r.id === e.target.value);
                if (next) setLeader(next.leader);
              }}
            >
              {active.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.kind === 'epic' ? 'Epic' : 'Single'} · Campaign {r.campaign}: {CAMPAIGNS[r.campaign].name} · {r.difficulty}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {mode === 'campaign' && sc && run ? (
          <div className="stack" style={{ marginTop: 12 }}>
            <div className="row between">
              <div>
                <div className="tiny muted">
                  Campaign {sc.campaign}: {CAMPAIGNS[sc.campaign].name} · {run.difficulty}
                </div>
                <h3 className="gold" style={{ fontSize: 20 }}>
                  {scenarioTitle(sc)}
                </h3>
              </div>
              {goals ? (
                <div className="pill">
                  <span>{goals.length === 3 ? 'Low / Mid / High' : goals.length === 2 ? 'Low / High' : 'VP goal'}</span>
                  <b>{goals.join(' / ')}</b>
                </div>
              ) : null}
            </div>
            <ul className="plain small">
              {sc.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            {carry?.reminders.length ? (
              <div className="note">
                <b>Carried over from earlier scenarios:</b>
                <ul className="plain">
                  {carry.reminders.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="small muted">Map: {CAMPAIGNS[sc.campaign].map}</div>
          </div>
        ) : null}
      </Panel>

      <div className="grid board" style={{ gridTemplateColumns: undefined }}>
        <Panel title="Leader">
          <label className="field">
            <span>Leader module</span>
            <select value={leader} onChange={(e) => setLeader(e.target.value as LeaderId)}>
              {LEADERS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          {leader !== 'none' ? (
            <div className="small" style={{ marginTop: 10 }}>
              <div className="ok">{leaderDef(leader).strength}</div>
              <div className="danger" style={{ marginTop: 4 }}>
                {leaderDef(leader).weakness}
              </div>
            </div>
          ) : null}
        </Panel>

        {mode === 'standard' || (sc && (sc.campaign === 1 || sc.campaign === 2 || sc.campaign === 5)) ? (
          <Panel title="Invader">
            {sc?.campaign === 5 && sc.stage === 4 ? (
              <div className="small">The final scenario is always played against the Gallax Hordes.</div>
            ) : (
              <>
                <label className="field">
                  <span>{sc?.campaign === 5 ? 'Modular Invader (pick or randomize)' : 'Invader board'}</span>
                  <select value={effectiveInvader} onChange={(e) => setInvader(e.target.value as InvaderId)}>
                    {INVADERS.filter((i) => (sc?.campaign === 5 ? MODULAR_C5.includes(i.id) : true)).map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </label>
                {sc?.campaign === 5 ? (
                  <button className="btn small ghost" style={{ marginTop: 8 }} onClick={() => setInvader(MODULAR_C5[Math.floor(Math.random() * MODULAR_C5.length)])}>
                    Random Invader
                  </button>
                ) : null}
              </>
            )}
            <p className="small muted" style={{ marginBottom: 0 }}>
              {invaderDef(effectiveInvader).summary}
              {invaderDef(effectiveInvader).map ? ` Map: ${invaderDef(effectiveInvader).map}.` : ''}
            </p>
          </Panel>
        ) : null}
      </div>

      <Panel
        title="Monuments"
        right={
          <span className="row" style={{ gap: 6 }}>
            <button className="btn small" onClick={randomize}>
              Randomize
            </button>
            <button className="btn small ghost" onClick={() => setVariants(defaultVariants())}>
              All basic
            </button>
          </span>
        }
      >
        <div className="monuments" style={{ marginTop: 6 }}>
          {MONUMENTS.map((m) => {
            const isArtillery = m.id === 'rssMars' && effectiveInvader === 'gallax';
            const v = isArtillery ? 'artillery' : variants[m.id];
            return (
              <div key={m.id} className="mon">
                <h4>{isArtillery ? 'Artillery' : m.name}</h4>
                {isArtillery ? (
                  <div className="variant">Replaces RSS Mars 1</div>
                ) : (
                  <select value={v} onChange={(e) => setVariants({ ...variants, [m.id]: e.target.value as MonumentVariant })} aria-label={`${m.name} variant`}>
                    {variantOptions(m.id, campaignNo).map((o) => (
                      <option key={o} value={o}>
                        {VARIANT_LABEL[o]}
                      </option>
                    ))}
                  </select>
                )}
                <div className="ability">{m.variants[v]}</div>
              </div>
            );
          })}
        </div>
      </Panel>

      <div style={{ marginTop: 18 }}>
        <button className="btn primary big block" disabled={!canStart} onClick={start}>
          Begin game
        </button>
      </div>
    </div>
  );
}
