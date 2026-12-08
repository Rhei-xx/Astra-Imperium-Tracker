import { useState } from 'react';
import { KHEMEX_EFFECTS, MONUMENTS, RES_LABEL, STRUCTURES, TRIBES, VARIANT_LABEL, invaderDef, leaderDef, monumentName } from '../data/game';
import { CAMPAIGNS, scenarioById, scenarioTitle } from '../data/scenarios';
import { canBuildStructures, conquestCost, endOfRoundKind, scenarioMods, setStructure } from '../rules/engine';
import { monumentBaseVP, scoreGame } from '../rules/scoring';
import type { GameState, InvaderState, Res } from '../rules/types';
import { RES } from '../rules/types';
import { BricksIcon, CardsIcon, GlobeIcon, PillarIcon, ResIcon, ShipIcon, SwordIcon, VPIcon } from '../components/Icons';
import { Panel, Sheet, Stepper } from '../components/ui';
import { EndRoundSheet } from './EndRoundSheet';
import { PlayCardSheet } from './PlayCardSheet';

type Upd = (g: GameState) => void;

const ROMAN = ['I', 'II', 'III', 'IV'];

export function Board({ game, update, onScore }: { game: GameState; update: Upd; onScore: () => void }) {
  const [sheet, setSheet] = useState<'play' | 'round' | 'menu' | null>(null);
  const [setRes, setSetRes] = useState<Res | null>(null);
  const score = scoreGame(game);
  const sc = scenarioById(game.setup.scenarioId);
  const roundOver = game.deckRemaining <= 0;
  const kind = endOfRoundKind(game);
  const endLabel = { invasion: 'Resolve the Invasion', repairs: 'Repair the ship', tribes: 'Tribe bonuses', hordes: 'Hordes advance', none: 'End the round' }[kind];

  const set = (patch: Partial<GameState>) => update({ ...game, ...patch });
  const setInv = (patch: Partial<InvaderState>) => update({ ...game, inv: { ...game.inv!, ...patch } });

  return (
    <div>
      {/* ---------------- status */}
      <div className="status">
        <div className="pill">
          <span>Round</span>
          <b>
            {game.round}/{game.setup.rounds}
          </b>
        </div>
        <div className="pill">
          <span>Turn</span>
          <b>{game.turn + (roundOver ? 0 : 1)}</b>
        </div>
        <div className="pill">
          <span>Deck</span>
          <b className="row nowrap" style={{ gap: 4 }}>
            <CardsIcon className="" />
            {game.deckRemaining}
          </b>
        </div>
        <div className="pill grow">
          <span>{sc ? `Campaign ${sc.campaign}: ${CAMPAIGNS[sc.campaign].name}` : 'Standard game'}</span>
          <b style={{ fontSize: 15 }}>
            {sc ? scenarioTitle(sc) : invaderDef(game.setup.invader).name}
            {score.goals ? <span className="gold"> · goal {score.goals.join('/')}</span> : null}
          </b>
        </div>
        <div className="pill">
          <span>VP now</span>
          <b className="row nowrap" style={{ gap: 4, color: 'var(--vp)' }}>
            <VPIcon className="" />
            {score.total}
          </b>
        </div>
      </div>

      {/* ---------------- primary actions */}
      <div className="row" style={{ marginTop: 14 }}>
        {game.phase === 'scoring' || game.phase === 'lost' ? (
          <button className="btn primary big" style={{ flex: 1 }} onClick={onScore}>
            <VPIcon /> {game.phase === 'lost' ? 'See final score' : 'Final scoring'}
          </button>
        ) : roundOver ? (
          <button className="btn primary big" style={{ flex: 1 }} onClick={() => setSheet('round')}>
            <SwordIcon /> {endLabel}
          </button>
        ) : (
          <button className="btn primary big" style={{ flex: 1 }} onClick={() => setSheet('play')}>
            <CardsIcon /> Play a card
          </button>
        )}
        <button className="btn big ghost" onClick={() => setSheet('menu')} aria-label="More game actions">
          ⋯
        </button>
      </div>
      {game.phase === 'scoring' ? (
        <p className="small muted center" style={{ margin: '6px 0 0' }}>
          All rounds are done. Fix anything on the board, then go to scoring.
        </p>
      ) : roundOver ? (
        <p className="small muted center" style={{ margin: '6px 0 0' }}>
          The deck is empty, so round {game.round} is over.
        </p>
      ) : game.deckRemaining <= 3 ? (
        <p className="small warn center" style={{ margin: '6px 0 0' }}>
          Last draw of the round{game.deckRemaining < 3 ? ` (only ${game.deckRemaining} card${game.deckRemaining === 1 ? '' : 's'})` : ''}.
        </p>
      ) : null}

      <div className="grid board">
        <div className="col">
          {/* ---------------- resources */}
          <Panel title="Resources">
            <div className="resources">
              {RES.map((r) => (
                <div key={r} className={`res ${r}`}>
                  <div className="name">
                    <ResIcon r={r} /> {RES_LABEL[r]}
                  </div>
                  <button className={`val ${game.resources[r] >= game.setup.resourceCap ? 'capped' : ''}`} onClick={() => setSetRes(r)} aria-label={`${RES_LABEL[r]}: ${game.resources[r]}. Tap to set`}>
                    {game.resources[r]}
                  </button>
                  <div className="pm">
                    <button aria-label={`Spend 1 ${RES_LABEL[r]}`} disabled={game.resources[r] <= 0} onClick={() => set({ resources: { ...game.resources, [r]: game.resources[r] - 1 } })}>
                      −
                    </button>
                    <button aria-label={`Gain 1 ${RES_LABEL[r]}`} disabled={game.resources[r] >= game.setup.resourceCap} onClick={() => set({ resources: { ...game.resources, [r]: game.resources[r] + 1 } })}>
                      +
                    </button>
                  </div>
                  <div className="track" aria-hidden>
                    {Array.from({ length: 10 }, (_, i) => (
                      <i key={i} className={i > game.setup.resourceCap ? 'off' : i <= game.resources[r] && i > 0 ? 'on' : ''} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="tiny muted" style={{ margin: '8px 0 0' }}>
              Cap {game.setup.resourceCap}. Card plays apply Structure bonuses for you; these buttons are for manual fixes.
            </p>
          </Panel>

          {/* ---------------- map */}
          <Panel title="Map">
            <div className="stat-row">
              <span className="label">
                <GlobeIcon /> Controlled locations <span className="tiny muted">(incl. Rome)</span>
              </span>
              <Stepper label="locations" value={game.locations} min={0} onChange={(v) => set({ locations: v, ...(v < 1 ? { phase: 'lost', lostReason: 'Rome has fallen.' } : {}) })} />
            </div>
            <div className="stat-row">
              <span className="label small muted">Next Conquest costs</span>
              <b className="row" style={{ gap: 4 }}>
                {conquestCost(game)} <ResIcon r="military" />
              </b>
            </div>
            {game.phase === 'lost' ? <div className="note danger">{game.lostReason}</div> : null}
          </Panel>

          {/* ---------------- structures */}
          <Panel title="Structures">
            <div className="chips">
              {STRUCTURES.map((s) => {
                const on = game.structures.includes(s.id);
                return (
                  <button
                    key={s.id}
                    className={`chip ${on ? 'on' : ''}`}
                    disabled={!canBuildStructures(game) && !on}
                    onClick={() => update(setStructure(game, s.id, !on))}
                    aria-pressed={on}
                  >
                    <BricksIcon /> {s.name}
                    <span className="eff">{s.bonus ? `+2 ${RES_LABEL[s.bonus]}` : `${s.vp} VP`}</span>
                  </button>
                );
              })}
            </div>
            {!canBuildStructures(game) ? <p className="tiny danger">Commodorus (Plague): no Structures this game.</p> : null}
          </Panel>
        </div>

        <div className="col">
          {/* ---------------- monuments */}
          <Panel title="Monuments">
            <div className="monuments">
              {[...MONUMENTS]
                .sort((a, b) => a.row - b.row || a.col - b.col)
                .map((m) => {
                  const cubes = game.monuments[m.id];
                  const v = game.setup.variants[m.id];
                  const done = cubes >= 2;
                  const base = done ? monumentBaseVP(game, m.id).vp : null;
                  return (
                    <div key={m.id} className={`mon ${done ? 'done' : ''}`}>
                      <h4>{monumentName(m.id, v)}</h4>
                      <div className="variant">{VARIANT_LABEL[v]}</div>
                      <div className="cubes">
                        {[0, 1].map((i) => (
                          <button
                            key={i}
                            className={`cube ${cubes > i ? 'on' : ''}`}
                            aria-label={`${m.name} cube ${i + 1}`}
                            aria-pressed={cubes > i}
                            onClick={() => set({ monuments: { ...game.monuments, [m.id]: cubes > i ? i : i + 1 } })}
                          />
                        ))}
                      </div>
                      {base !== null ? (
                        <span className="vp">
                          <VPIcon className="" />
                          {base}
                        </span>
                      ) : null}
                      <div className="ability">{m.variants[v]}</div>
                    </div>
                  );
                })}
            </div>
          </Panel>

          <CampaignPanels game={game} update={update} />
          {game.inv ? <InvaderPanel game={game} setInv={setInv} /> : null}
        </div>

        <div className="col">
          {/* ---------------- VP */}
          <Panel title="Veneration Points" gold>
            <div className="vp-big">
              <div className="num">
                <VPIcon />
                {score.total}
              </div>
              <div>
                <div className="tiny muted">Emperor rank</div>
                <div className="rank">{score.rank}</div>
              </div>
            </div>
            {score.goals ? <GoalBar total={score.total} goals={score.goals} /> : null}
            <details style={{ marginTop: 8 }}>
              <summary>Breakdown</summary>
              <table className="breakdown">
                <tbody>
                  {score.lines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        {l.label}
                        {l.detail ? <div className="tiny muted">{l.detail}</div> : null}
                      </td>
                      <td>{l.vp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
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

          <Reminders game={game} />

          <Panel title="Log">
            <ul className="log">
              {[...game.log].reverse().map((l, i) => (
                <li key={i}>
                  <b>R{l.round}</b>
                  {l.text}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      {sheet === 'play' ? (
        <PlayCardSheet
          game={game}
          onClose={() => setSheet(null)}
          onPlay={(g) => {
            update(g);
            setSheet(null);
          }}
        />
      ) : null}
      {sheet === 'round' ? (
        <EndRoundSheet
          game={game}
          onClose={() => setSheet(null)}
          onDone={(g) => {
            update(g);
            setSheet(null);
            if (g.phase === 'scoring' || g.phase === 'lost') onScore();
          }}
        />
      ) : null}
      {sheet === 'menu' ? <GameMenu game={game} update={update} onClose={() => setSheet(null)} onScore={onScore} openRound={() => setSheet('round')} /> : null}
      {setRes ? (
        <Sheet title={`Set ${RES_LABEL[setRes]}`} onClose={() => setSetRes(null)}>
          <div className="row" style={{ justifyContent: 'center' }}>
            {Array.from({ length: game.setup.resourceCap + 1 }, (_, v) => (
              <button
                key={v}
                className={`btn ${v === game.resources[setRes] ? 'cyan' : ''}`}
                style={{ width: 56 }}
                onClick={() => {
                  set({ resources: { ...game.resources, [setRes]: v } });
                  setSetRes(null);
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

export function GoalBar({ total, goals }: { total: number; goals: number[] }) {
  const max = Math.max(goals[goals.length - 1] + 3, total + 1);
  const labels = goals.length === 3 ? ['Low', 'Mid', 'High'] : goals.length === 2 ? ['Low', 'High'] : ['Goal'];
  return (
    <div>
      <div className="goal-bar" aria-hidden>
        <div className="fill" style={{ width: `${Math.max(0, Math.min(100, (total / max) * 100))}%` }} />
        {goals.map((gv) => (
          <div key={gv} className="mark" style={{ left: `${(gv / max) * 100}%` }} />
        ))}
      </div>
      <div className="row small" style={{ gap: 12 }}>
        {goals.map((gv, i) => (
          <span key={i} className={total >= gv ? 'ok' : 'muted'}>
            {labels[i]} {gv}
            {total >= gv ? ' ✓' : ` (−${gv - total})`}
          </span>
        ))}
      </div>
    </div>
  );
}

function CampaignPanels({ game, update }: { game: GameState; update: Upd }) {
  const mods = scenarioMods(game);
  const blocks: React.ReactNode[] = [];
  if (mods.cardCubes) {
    blocks.push(
      <Panel title="Scenario card" key="cubes">
        <div className="stat-row">
          <span>Cubes on the scenario card</span>
          <Stepper value={game.scenarioCubes} onChange={(v) => update({ ...game, scenarioCubes: v })} />
        </div>
        {mods.repelVP ? null : null}
      </Panel>,
    );
  }
  if (mods.repelVP) {
    blocks.push(
      <Panel title="Invasions repelled" key="repel">
        <div className="stat-row">
          <span>Repelled by paying Military</span>
          <Stepper value={game.repelledByMilitary} max={3} onChange={(v) => update({ ...game, repelledByMilitary: v })} />
        </div>
      </Panel>,
    );
  }
  if (game.c3 && game.setup.campaign === 3) {
    const c3 = game.c3;
    const setC3 = (p: Partial<typeof c3>) => update({ ...game, c3: { ...c3, ...p } });
    blocks.push(
      <Panel title="Civilization ship" key="c3">
        <div className="planets" aria-label={`Ship at ${c3.planet === 0 ? 'Roma Burning' : c3.planet === 7 ? 'Constantius' : `planet ${c3.planet}`}`}>
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} className={`${i < c3.planet ? 'past' : ''} ${i === c3.planet ? 'on' : ''} ${i === 7 ? 'end' : ''}`} title={i === 0 ? 'Roma Burning' : i === 7 ? 'Constantius' : `Planet ${i}`} />
          ))}
        </div>
        <div className="tiny muted">Roma Burning → 6 planets → Constantius</div>
        <div className="stat-row">
          <span className="label">
            <ShipIcon /> Ship position
          </span>
          <Stepper value={c3.planet} max={7} onChange={(v) => setC3({ planet: v })} />
        </div>
        <div className="stat-row">
          <span>Take-offs this scenario</span>
          <Stepper value={c3.takeOffs} onChange={(v) => setC3({ takeOffs: v })} />
        </div>
        <div className="stat-row">
          <span>Landed probes</span>
          <Stepper value={c3.probes} onChange={(v) => setC3({ probes: v })} />
        </div>
        <div className="stat-row">
          <span>VP of the current planet</span>
          <Stepper value={c3.planetVP} onChange={(v) => setC3({ planetVP: v })} />
        </div>
      </Panel>,
    );
  }
  if (game.c4 && game.setup.campaign === 4) {
    const c4 = game.c4;
    blocks.push(
      <Panel title="Constantius" key="c4">
        <div className="stat-row">
          <span>Cards in the Lock Deck</span>
          <Stepper value={c4.lockedDeck} onChange={(v) => update({ ...game, c4: { ...c4, lockedDeck: v } })} />
        </div>
        <p className="tiny muted" style={{ margin: '4px 0' }}>
          Adapt and Learn costs {Math.max(0, 10 - c4.lockedDeck)} Industry right now (10 minus the locked cards). Use "Other card" to pay it, then lower the Lock Deck.
        </p>
        <div className="small" style={{ marginTop: 8 }}>
          Active tribes (your cube is on the linked space):
        </div>
        <div className="chips" style={{ marginTop: 6 }}>
          {TRIBES.map((t, i) => (
            <button
              key={t.id}
              className={`chip ${c4.tribes[i] ? 'on' : ''}`}
              aria-pressed={c4.tribes[i]}
              onClick={() => update({ ...game, c4: { ...c4, tribes: c4.tribes.map((x, j) => (j === i ? !x : x)) } })}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Panel>,
    );
  }
  return <>{blocks}</>;
}

function InvaderPanel({ game, setInv }: { game: GameState; setInv: (p: Partial<InvaderState>) => void }) {
  const inv = game.inv!;
  const def = invaderDef(game.setup.invader);
  const score = scoreGame(game);
  let body: React.ReactNode = null;
  switch (game.setup.invader) {
    case 'khemex':
      body = (
        <>
          <div className="small">Tap a location to switch its effect off when you conquer it (or back on if you lose it).</div>
          <div className="stack" style={{ marginTop: 8 }}>
            {KHEMEX_EFFECTS.map((e, i) => (
              <button key={e.label} className={`choice ${inv.khemexActive[i] ? 'sel' : ''}`} onClick={() => setInv({ khemexActive: inv.khemexActive.map((x, j) => (j === i ? !x : x)) })}>
                <b>
                  {e.label} · {inv.khemexActive[i] ? 'Khemex controls it' : 'Yours'}
                </b>
                <div className="small muted">{e.text}</div>
              </button>
            ))}
          </div>
          <div className="stat-row">
            <span>Khemex Prime VP</span>
            <b>{score.khemexVP}</b>
          </div>
        </>
      );
      break;
    case 'dawnward':
      body = (
        <>
          <div className="stat-row">
            <span>Active peace agreements (max 3 per round)</span>
            <Stepper value={inv.peaceAgreements} onChange={(v) => setInv({ peaceAgreements: v })} />
          </div>
          <div className="stat-row">
            <span>Gain icons on those agreements</span>
            <Stepper value={inv.peaceGainIcons} onChange={(v) => setInv({ peaceGainIcons: v })} />
          </div>
          <div className="small muted">Invasion Military cost is reduced by {2 * inv.peaceGainIcons}. Pay agreements' Gain again at the start of rounds 2 and 3.</div>
        </>
      );
      break;
    case 'alpsbreaker':
      body = (
        <div className="stat-row">
          <span>Strike Points completed</span>
          <Stepper value={inv.strikePoints} max={3} onChange={(v) => setInv({ strikePoints: v })} />
        </div>
      );
      break;
    case 'nordhelm':
      body = (
        <div className="stat-row">
          <span>Captured cards rescued</span>
          <Stepper value={inv.rescued} max={4} onChange={(v) => setInv({ rescued: v })} />
        </div>
      );
      break;
    case 'aegis':
      body = (
        <>
          <div className="stat-row">
            <span>Roman Dominance</span>
            <Stepper value={inv.romanDominance} onChange={(v) => setInv({ romanDominance: v })} />
          </div>
          <div className="stat-row">
            <span>Hellenarchy Dominance</span>
            <Stepper value={inv.hellenDominance} onChange={(v) => setInv({ hellenDominance: v })} />
          </div>
        </>
      );
      break;
    case 'gallax':
      body = (
        <>
          <div className="stat-row">
            <span>Hordes on the map</span>
            <Stepper value={inv.hordes} onChange={(v) => setInv({ hordes: v })} />
          </div>
          <div className="stat-row">
            <span>Legions</span>
            <Stepper value={inv.legions} onChange={(v) => setInv({ legions: v })} />
          </div>
          <div className="stat-row">
            <span>Fortified locations</span>
            <Stepper value={inv.fortified} onChange={(v) => setInv({ fortified: v })} />
          </div>
          <div className="tiny muted">Fortify: X+1 Industry (X = fortified). Mobilize: X+1 Science (X = Legions). March: Military as movement.</div>
        </>
      );
      break;
  }
  return (
    <Panel title={def.name}>
      <p className="small muted" style={{ marginTop: 0 }}>
        {def.summary}
      </p>
      {body}
    </Panel>
  );
}

function Reminders({ game }: { game: GameState }) {
  const sc = scenarioById(game.setup.scenarioId);
  const leader = leaderDef(game.setup.leader);
  const abilities = MONUMENTS.filter((m) => game.monuments[m.id] >= 2).map((m) => ({ name: monumentName(m.id, game.setup.variants[m.id]), text: m.variants[game.setup.variants[m.id]] }));
  if (!sc && leader.id === 'none' && !abilities.length) return null;
  return (
    <Panel title="Reminders">
      {sc ? (
        <div>
          <div className="gold small" style={{ fontFamily: 'var(--head)' }}>
            {scenarioTitle(sc)}
          </div>
          <ul className="plain small">
            {sc.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {leader.id !== 'none' ? (
        <div className="small" style={{ marginTop: 8 }}>
          <div className="gold" style={{ fontFamily: 'var(--head)' }}>
            {leader.name}
          </div>
          <div className="ok">{leader.strength}</div>
          <div className="danger">{leader.weakness}</div>
        </div>
      ) : null}
      {abilities.length ? (
        <div className="small" style={{ marginTop: 8 }}>
          <div className="gold" style={{ fontFamily: 'var(--head)' }}>
            <PillarIcon className="" /> Built Monuments
          </div>
          <ul className="plain">
            {abilities.map((a) => (
              <li key={a.name}>
                <b>{a.name}:</b> {a.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Panel>
  );
}

function GameMenu({ game, update, onClose, onScore, openRound }: { game: GameState; update: Upd; onClose: () => void; onScore: () => void; openRound: () => void }) {
  const [notes, setNotes] = useState(game.notes);
  return (
    <Sheet title="Game" onClose={onClose}>
      <div className="stack">
        <div className="stat-row">
          <span className="label">
            <CardsIcon /> Cards left in the deck this round
          </span>
          <Stepper value={game.deckRemaining} onChange={(v) => update({ ...game, deckRemaining: v })} />
        </div>
        <div className="stat-row">
          <span>Full deck size (reshuffled each round)</span>
          <Stepper value={game.deckTotal} onChange={(v) => update({ ...game, deckTotal: v })} />
        </div>
        <div className="stat-row">
          <span>Manual VP adjustment</span>
          <Stepper value={game.adjustVP} min={-50} onChange={(v) => update({ ...game, adjustVP: v })} />
        </div>
        <label className="field">
          <span>Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== game.notes && update({ ...game, notes })} />
        </label>
        <hr className="sep" />
        {game.deckRemaining > 0 ? (
          <button
            className="btn block"
            onClick={() => {
              onClose();
              openRound();
            }}
          >
            End the round now
          </button>
        ) : null}
        <button
          className="btn cyan block"
          onClick={() => {
            onClose();
            onScore();
          }}
        >
          Go to scoring
        </button>
        <button
          className="btn danger block"
          onClick={() => {
            if (confirm('Mark this game as lost (for example, Rome fell or a scenario rule failed)?')) {
              update({ ...game, phase: 'lost', lostReason: game.lostReason ?? 'Game lost.' });
              onClose();
              onScore();
            }
          }}
        >
          I lost the game
        </button>
        <p className="tiny muted">Round {ROMAN[game.round - 1]} · {game.log.length} log entries</p>
      </div>
    </Sheet>
  );
}
