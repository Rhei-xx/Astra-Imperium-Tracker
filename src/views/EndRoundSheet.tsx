import { useMemo, useState } from 'react';
import { RES_LABEL, TRIBES, monumentName, structureDef } from '../data/game';
import {
  advanceRound,
  applyInvasionChoice,
  endOfRoundKind,
  ignoreInvasion,
  invasionPlan,
  log,
  misdirectionCheck,
  repairsInfo,
  scenarioMods,
  setStructure,
  tribeCost,
} from '../rules/engine';
import { applyGain, costText, gainText, payText, planPayment } from '../rules/resources';
import type { Cost, GameState, MonumentId, Res } from '../rules/types';
import { MONUMENT_IDS, RES } from '../rules/types';
import { ResIcon } from '../components/Icons';
import { ResPicker, ResSteppers, Sheet, Stepper } from '../components/ui';

type Step = 'inflation' | 'misdirection' | 'invasion' | 'repairs' | 'tribes' | 'hordes' | 'aegis' | 'rssFree' | 'calculigula' | 'khemexC' | 'done';

function buildSteps(game: GameState): Step[] {
  const kind = endOfRoundKind(game);
  const mods = scenarioMods(game);
  const steps: Step[] = [];
  if (kind === 'invasion') {
    if (mods.inflation && game.structures.length) steps.push('inflation');
    if (mods.misdirection) steps.push('misdirection');
    const plan = invasionPlan(game);
    for (let i = 0; i < Math.max(1, plan.times); i++) steps.push('invasion');
    if (game.monuments.rssMars >= 2 && game.setup.variants.rssMars === 'v2') steps.push('rssFree');
    if (game.setup.leader === 'calculigula' && game.round <= 2) steps.push('calculigula');
    if (game.setup.invader === 'khemex' && game.inv?.khemexActive[2]) steps.push('khemexC');
  } else if (kind === 'repairs') {
    steps.push('repairs');
  } else if (kind === 'tribes') {
    steps.push('tribes');
  } else if (kind === 'hordes') {
    if (mods.misdirection) steps.push('misdirection');
    steps.push('hordes');
  } else {
    if (mods.misdirection) steps.push('misdirection');
    steps.push('aegis');
  }
  steps.push('done');
  return steps;
}

export function EndRoundSheet({ game, onClose, onDone }: { game: GameState; onClose: () => void; onDone: (g: GameState) => void }) {
  const steps = useMemo(() => buildSteps(game), [game]);
  const [i, setI] = useState(0);
  const [g, setG] = useState<GameState>(game);
  const step = g.phase === 'lost' ? 'done' : steps[i];
  const next = (ng: GameState) => {
    setG(ng);
    setI((x) => Math.min(steps.length - 1, x + 1));
  };
  const last = g.round >= g.setup.rounds;

  return (
    <Sheet title={`End of round ${g.round}`} onClose={onClose}>
      <div className="row tiny muted" style={{ marginBottom: 10 }}>
        Step {Math.min(i + 1, steps.length)} of {steps.length}
      </div>
      {step === 'inflation' && <InflationStep g={g} next={next} />}
      {step === 'misdirection' && <MisdirectionStep g={g} next={next} />}
      {step === 'invasion' && <InvasionStep g={g} next={next} />}
      {step === 'repairs' && <RepairsStep g={g} next={next} />}
      {step === 'tribes' && <TribesStep g={g} next={next} />}
      {step === 'hordes' && <HordesStep g={g} next={next} />}
      {step === 'aegis' && <AegisStep g={g} next={next} />}
      {step === 'rssFree' && <RssFreeStep g={g} next={next} />}
      {step === 'calculigula' && <CalculigulaStep g={g} next={next} />}
      {step === 'khemexC' && <KhemexCStep g={g} next={next} />}
      {step === 'done' && (
        <div className="stack">
          {g.phase === 'lost' ? (
            <div className="note danger">
              <b>Defeat.</b> {g.lostReason}
            </div>
          ) : (
            <div className="note cyan">{last ? 'That was the final round. Time to total your Veneration Points.' : `Round ${g.round + 1} starts with the discard pile shuffled into a fresh deck of ${g.deckTotal} cards.`}</div>
          )}
          <button className="btn primary big block" onClick={() => onDone(g.phase === 'lost' ? g : advanceRound(g))}>
            {g.phase === 'lost' ? 'See final score' : last ? 'Go to final scoring' : `Start round ${g.round + 1}`}
          </button>
        </div>
      )}
    </Sheet>
  );
}

type StepProps = { g: GameState; next: (g: GameState) => void };

function lose(g: GameState, reason: string): GameState {
  const n = structuredClone(g);
  n.phase = 'lost';
  n.lostReason = reason;
  log(n, `Defeat: ${reason}`);
  return n;
}

function InflationStep({ g, next }: StepProps) {
  const need = 2 * g.structures.length;
  const [pay, setPay] = useState<Cost>({});
  const total = RES.reduce((n, r) => n + (pay[r] ?? 0), 0);
  return (
    <div className="stack">
      <h4 className="gold">Inflation</h4>
      <p className="small">
        Before the Invasion, pay 2 Resources of your choice for each built Structure: <b>{need}</b> in total. RSS Mars 1 can't cancel this.
      </p>
      <ResSteppers value={pay} onChange={setPay} max={g.resources} />
      <button
        className="btn primary block"
        disabled={total !== need}
        onClick={() => {
          const n = structuredClone(g);
          for (const r of RES) n.resources[r] -= pay[r] ?? 0;
          log(n, `Inflation: paid ${costText(pay)}.`);
          next(n);
        }}
      >
        Pay {total}/{need}
      </button>
      <button className="btn danger block" onClick={() => next(lose(g, "Couldn't pay for Inflation."))}>
        I can't pay. I lose.
      </button>
    </div>
  );
}

function MisdirectionStep({ g, next }: StepProps) {
  const c = misdirectionCheck(g)!;
  return (
    <div className="stack">
      <h4 className="gold">Misdirection check</h4>
      <p className="small">
        At the end of round {g.round}, your most plentiful Resource must be <b>{RES_LABEL[c.required]}</b>.
      </p>
      <div className="row">
        {RES.map((r) => (
          <span key={r} className="row" style={{ gap: 4 }}>
            <ResIcon r={r} /> {g.resources[r]}
          </span>
        ))}
      </div>
      {c.ok ? <div className="note cyan">Passed.</div> : <div className="note danger">{RES_LABEL[c.required]} is not strictly your highest Resource.</div>}
      <button className="btn primary block" onClick={() => next(g)}>
        {c.ok ? 'Continue' : 'Continue anyway (a tie counts for me)'}
      </button>
      {!c.ok ? (
        <button className="btn danger block" onClick={() => next(lose(g, 'Failed the Misdirection check.'))}>
          I lose
        </button>
      ) : null}
    </div>
  );
}

function InvasionStep({ g, next }: StepProps) {
  const [prefer, setPrefer] = useState<Res>('military');
  const plan = invasionPlan(g, prefer);
  const mods = scenarioMods(g);
  const [plunderPick, setPlunderPick] = useState<MonumentId | null>(null);
  const plunderable = MONUMENT_IDS.filter((m) => g.monuments[m] > 0);
  const needPlunder = !!mods.plunder;
  const v1 = g.monuments.rssMars >= 2 && g.setup.variants.rssMars === 'v1';

  function finish(n: GameState) {
    if (needPlunder && n.phase !== 'lost') {
      if (!plunderPick) return next(lose(n, 'Plunder: no Monument cube left to remove.'));
      const x = structuredClone(n);
      x.monuments[plunderPick] -= 1;
      log(x, `Plunder: removed a cube from ${monumentName(plunderPick, x.setup.variants[plunderPick])}.`);
      return next(x);
    }
    next(n);
  }

  const plunderBlock = needPlunder ? (
    <div className="note">
      <b>Plunder of the Capital:</b> remove a Monument cube {plunderable.length ? '(choose)' : '(you have none, so you lose)'}
      <div className="chips" style={{ marginTop: 6 }}>
        {plunderable.map((m) => (
          <button key={m} className={`chip ${plunderPick === m ? 'sel' : ''}`} onClick={() => setPlunderPick(m)}>
            {monumentName(m, g.setup.variants[m])} ({g.monuments[m]})
          </button>
        ))}
      </div>
    </div>
  ) : null;
  const plunderReady = !needPlunder || !plunderable.length || !!plunderPick;

  return (
    <div className="stack">
      <div className="row">
        <span className="act-badge">{['I', 'II', 'III'][plan.act - 1]}</span>
        <h4 className="gold">Invasion: Act {['I', 'II', 'III'][plan.act - 1]}</h4>
      </div>
      {plan.notes.map((n) => (
        <div key={n} className="note cyan small">
          {n}
        </div>
      ))}
      <div className="row small muted">
        You have {g.resources.military} Military · {g.locations} location{g.locations > 1 ? 's' : ''}
      </div>
      {plunderBlock}
      {plan.ignoredByRssMars ? (
        <>
          <div className="note cyan">RSS Mars 1 is complete: you ignore this Invasion.</div>
          <button className="btn primary block" disabled={!plunderReady} onClick={() => finish(ignoreInvasion(g, 'RSS Mars 1'))}>
            Continue
          </button>
        </>
      ) : (
        <>
          {v1 ? (
            <div>
              <div className="small">RSS Mars 1: pay the Military cost with…</div>
              <ResPicker value={prefer} onChange={setPrefer} />
            </div>
          ) : null}
          {plan.choices.map((c) => (
            <button key={c.key} className="choice" disabled={!c.affordable || !plunderReady} onClick={() => finish(applyInvasionChoice(g, c))}>
              <b>{c.label}</b>
              <div className="small muted">{c.detail}</div>
            </button>
          ))}
        </>
      )}
    </div>
  );
}

function RepairsStep({ g, next }: StepProps) {
  const info = repairsInfo(g);
  const [structure, setStructure_] = useState<string | null>(null);
  const [cubes, setCubes] = useState<MonumentId[]>([]);
  const canPay = g.resources.industry >= info.industry;
  const needCubes = info.act === 2 ? 1 : 2;
  const cubeTotal = MONUMENT_IDS.reduce((n, m) => n + g.monuments[m], 0);
  const canAlt = info.act === 1 ? g.structures.length > 0 : cubeTotal >= needCubes;

  function payIndustry() {
    const n = structuredClone(g);
    n.resources.industry -= info.industry;
    log(n, `Repairs (Act ${info.act}): paid ${info.industry} Industry.`);
    next(n);
  }
  function alt() {
    let n = structuredClone(g);
    if (info.act === 1 && structure) {
      n = setStructure(n, structure as never, false);
      log(n, `Repairs (Act 1): discarded ${structureDef(structure as never).name}; it is shuffled back into the deck.`);
    } else {
      for (const m of cubes) n.monuments[m] = Math.max(0, n.monuments[m] - 1);
      log(n, `Repairs (Act ${info.act}): removed ${cubes.length} Monument cube(s).`);
    }
    next(n);
  }
  function fail() {
    const n = structuredClone(g);
    n.resources.industry = 0;
    log(n, `Repairs (Act ${info.act}): couldn't pay. Lost all Industry.`);
    next(n);
  }
  const counts = (m: MonumentId) => cubes.filter((x) => x === m).length;

  return (
    <div className="stack">
      <div className="row">
        <span className="act-badge">{['I', 'II', 'III'][info.act - 1]}</span>
        <h4 className="gold">Repairs: Act {['I', 'II', 'III'][info.act - 1]}</h4>
      </div>
      <button className="choice" disabled={!canPay} onClick={payIndustry}>
        <b>Pay {info.industry} Industry</b>
        <div className="small muted">You have {g.resources.industry}.</div>
      </button>
      <div className="choice" style={{ cursor: 'default', opacity: canAlt ? 1 : 0.5 }}>
        <b>{info.alt}</b>
        {info.act === 1 ? (
          <div className="chips" style={{ marginTop: 8 }}>
            {g.structures.map((s) => (
              <button key={s} className={`chip ${structure === s ? 'sel' : ''}`} onClick={() => setStructure_(s)}>
                {structureDef(s).name}
              </button>
            ))}
          </div>
        ) : (
          <div className="chips" style={{ marginTop: 8 }}>
            {MONUMENT_IDS.filter((m) => g.monuments[m] > 0).map((m) => (
              <button
                key={m}
                className={`chip ${counts(m) ? 'sel' : ''}`}
                onClick={() => {
                  if (counts(m) < g.monuments[m] && cubes.length < needCubes) setCubes([...cubes, m]);
                  else setCubes(cubes.filter((x) => x !== m));
                }}
              >
                {monumentName(m, g.setup.variants[m])} {counts(m) ? `−${counts(m)}` : ''}
              </button>
            ))}
          </div>
        )}
        <button className="btn small" style={{ marginTop: 8 }} disabled={!canAlt || (info.act === 1 ? !structure : cubes.length !== needCubes)} onClick={alt}>
          Take this penalty
        </button>
      </div>
      {!canPay && !canAlt ? (
        <button className="btn danger block" onClick={fail}>
          Can't do either: lose all Industry
        </button>
      ) : null}
    </div>
  );
}

function TribesStep({ g, next }: StepProps) {
  const [n, setN] = useState<GameState>(g);
  const [paid, setPaid] = useState(g.round === 1);
  const cost = tribeCost(g);
  const payment = planPayment(n.resources, cost);
  const active = TRIBES.map((t, i) => ({ ...t, i })).filter((t) => n.c4?.tribes[t.i]);
  const [used, setUsed] = useState<string[]>([]);

  function apply(id: string, fn: (x: GameState) => void) {
    const x = structuredClone(n);
    fn(x);
    setN(x);
    setUsed([...used, id]);
  }

  return (
    <div className="stack">
      <h4 className="gold">Tribe bonuses: round {g.round}</h4>
      <p className="small">
        {g.round === 1 ? 'After round 1, all Tribe bonuses are free.' : `To gain all Tribe bonuses this round, pay ${costText(cost)}.`} Active tribes are the ones with your control cube on the linked space.
      </p>
      {!paid ? (
        <button
          className="btn cyan block"
          disabled={!payment}
          onClick={() => {
            const x = structuredClone(n);
            for (const r of RES) x.resources[r] -= payment![r];
            log(x, `Tribe bonuses: paid ${payText(payment!)}.`);
            setN(x);
            setPaid(true);
          }}
        >
          Pay {costText(cost)}
        </button>
      ) : null}
      {paid ? (
        active.length ? (
          active.map((t) => {
            const done = used.includes(t.id);
            const button = (label: string, fn: (x: GameState) => void) => (
              <button className="btn small" disabled={done} onClick={() => apply(t.id, fn)}>
                {done ? 'Done' : label}
              </button>
            );
            let control: React.ReactNode = <span className="tiny muted">Do this on the board.</span>;
            const dbl = (r: Res) => (x: GameState) => {
              x.resources[r] = Math.min(x.setup.resourceCap, x.resources[r] * 2);
              log(x, `Tribe: doubled ${r} to ${x.resources[r]}.`);
            };
            if (t.id === 'dblM') control = button('Double', dbl('military'));
            if (t.id === 'dblS') control = button('Double', dbl('science'));
            if (t.id === 'dblI') control = button('Double', dbl('industry'));
            if (t.id === 'gainI' || t.id === 'gainS') {
              const r: Res = t.id === 'gainI' ? 'industry' : 'science';
              control = button('Gain 2', (x) => {
                const res = applyGain(x, { [r]: 2 });
                x.resources = res.resources;
                log(x, `Tribe: ${gainText(res)}.`);
              });
            }
            if (t.id === 'unlock')
              control = button('Unlock 1 card', (x) => {
                if (x.c4 && x.c4.lockedDeck > 0) {
                  x.c4.lockedDeck -= 1;
                  x.deckTotal += 1;
                  log(x, 'Tribe: unlocked the top card of the Lock Deck.');
                }
              });
            return (
              <div key={t.id} className="stat-row">
                <span className="small">{t.label}</span>
                {control}
              </div>
            );
          })
        ) : (
          <div className="note small">No active tribes. Mark them in the Constantius panel on the board.</div>
        )
      ) : null}
      <button className="btn primary block" onClick={() => next(n)}>
        Continue
      </button>
    </div>
  );
}

function HordesStep({ g, next }: StepProps) {
  const [n, setN] = useState<GameState>(g);
  const inv = n.inv!;
  const set = (patch: Partial<typeof inv>) => setN({ ...n, inv: { ...inv, ...patch } });
  return (
    <div className="stack">
      <h4 className="gold">The Gallax Hordes advance</h4>
      <ul className="plain small">
        <li>Advance every horde 1 space toward Rome, inner spaces first.</li>
        <li>Horde meets a lone control cube: both are destroyed. Meets a Legion: both destroyed. Meets a horde: one is destroyed.</li>
        <li>Horde reaches Rome: destroy it and a Monument cube or a Structure (if you can't, you lose).</li>
        {g.round < 3 ? <li>Then spawn 1 new horde in 4 outer spaces of your choice.</li> : null}
      </ul>
      <div className="stat-row">
        <span>Hordes on the map</span>
        <Stepper value={inv.hordes} onChange={(v) => set({ hordes: v })} />
      </div>
      <div className="stat-row">
        <span>Legions</span>
        <Stepper value={inv.legions} onChange={(v) => set({ legions: v })} />
      </div>
      <div className="stat-row">
        <span>Fortified locations</span>
        <Stepper value={inv.fortified} onChange={(v) => set({ fortified: v })} />
      </div>
      <div className="stat-row">
        <span>Controlled locations (incl. Rome)</span>
        <Stepper value={n.locations} min={0} onChange={(v) => setN({ ...n, locations: v })} />
      </div>
      <button className="btn primary block" onClick={() => next(n.locations < 1 ? lose(n, 'Rome has fallen.') : n)}>
        Continue
      </button>
      <button className="btn danger block" onClick={() => next(lose(n, 'A horde reached Rome and nothing could be destroyed.'))}>
        A horde took Rome. I lose.
      </button>
    </div>
  );
}

function AegisStep({ g, next }: StepProps) {
  const [n, setN] = useState<GameState>(g);
  const inv = n.inv!;
  return (
    <div className="stack">
      <h4 className="gold">Aegis Hellenarchy</h4>
      <p className="small">There is no Invasion. Update the Dominance totals if needed.</p>
      <div className="stat-row">
        <span>Roman Victories (Dominance)</span>
        <Stepper value={inv.romanDominance} onChange={(v) => setN({ ...n, inv: { ...inv, romanDominance: v } })} />
      </div>
      <div className="stat-row">
        <span>Hellenarchy Victories (Dominance)</span>
        <Stepper value={inv.hellenDominance} onChange={(v) => setN({ ...n, inv: { ...inv, hellenDominance: v } })} />
      </div>
      <button className="btn primary block" onClick={() => next(n)}>
        Continue
      </button>
    </div>
  );
}

function RssFreeStep({ g, next }: StepProps) {
  const [r, setR] = useState<Res | undefined>();
  return (
    <div className="stack">
      <h4 className="gold">RSS Mars 1: free Conquest</h4>
      <p className="small">After the Invasion, add a control cube to a new location at no cost.</p>
      <ResPicker value={r} onChange={setR} />
      <button
        className="btn primary block"
        disabled={!r}
        onClick={() => {
          const n = structuredClone(g);
          n.locations += 1;
          const res = applyGain(n, { [r!]: 1 });
          n.resources = res.resources;
          log(n, `RSS Mars 1: free Conquest. Now ${n.locations} locations. ${gainText(res)}.`);
          next(n);
        }}
      >
        Take the location
      </button>
      <button className="btn ghost block" onClick={() => next(g)}>
        Skip
      </button>
    </div>
  );
}

function CalculigulaStep({ g, next }: StepProps) {
  const [pick, setPick] = useState<Res[]>([]);
  return (
    <div className="stack">
      <h4 className="gold">Calculigula: Wasted Resources</h4>
      <p className="small">Choose 2 Resource types to set to 0.</p>
      <div className="chips">
        {RES.map((r) => (
          <button key={r} className={`chip ${pick.includes(r) ? 'sel' : ''}`} onClick={() => setPick(pick.includes(r) ? pick.filter((x) => x !== r) : [...pick, r].slice(-2))}>
            <ResIcon r={r} /> {RES_LABEL[r]} ({g.resources[r]})
          </button>
        ))}
      </div>
      <button
        className="btn primary block"
        disabled={pick.length !== 2}
        onClick={() => {
          const n = structuredClone(g);
          for (const r of pick) n.resources[r] = 0;
          log(n, `Wasted Resources: set ${pick.join(' and ')} to 0.`);
          next(n);
        }}
      >
        Set to 0
      </button>
    </div>
  );
}

function KhemexCStep({ g, next }: StepProps) {
  return (
    <div className="stack">
      <h4 className="gold">Khemex location C</h4>
      <p className="small">You gain 1 Industry and 1 Science for free after each Invasion.</p>
      <button
        className="btn primary block"
        onClick={() => {
          const n = structuredClone(g);
          const res = applyGain(n, { industry: 1, science: 1 });
          n.resources = res.resources;
          log(n, `Khemex C: ${gainText(res)}.`);
          next(n);
        }}
      >
        Gain them
      </button>
    </div>
  );
}
