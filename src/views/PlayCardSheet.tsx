import { useMemo, useState } from 'react';
import { ALL_CARDS, BASE_CARDS, type CardDef } from '../data/cards';
import { RES_LABEL, monumentName, structureDef } from '../data/game';
import {
  canBuildStructures,
  conquestCost,
  monumentActionCost,
  playTurn,
  scenarioMods,
  structureActionCost,
  type PlayChoice,
} from '../rules/engine';
import { addCost, applyGain, costText, gainText, interchangeable, payText, planPayment, toCost } from '../rules/resources';
import type { Cost, GameState, Res, Resources } from '../rules/types';
import { RES } from '../rules/types';
import { ResIcon, ResList } from '../components/Icons';
import { CostIcons, ResPicker, ResSteppers, Seg, Sheet } from '../components/ui';

function deckCards(game: GameState): CardDef[] {
  const c3 = game.setup.mode === 'campaign' && game.setup.campaign === 3;
  let list = BASE_CARDS.filter((c) => !(c3 && (c.kind === 'conquest' || c.kind === 'tribute')));
  if (game.setup.invader === 'gallax') {
    list = list.filter((c) => c.monument !== 'rssMars');
    list.push(...ALL_CARDS.filter((c) => c.module === 'gallax'));
  }
  if (c3) list.push(...ALL_CARDS.filter((c) => c.module === 'c3'));
  if (game.setup.leader === 'kallax') list.push(ALL_CARDS.find((c) => c.id === 'edict')!);
  return list;
}

const KIND_LABEL: Record<string, string> = {
  monument: 'Monument',
  structure: 'Structure',
  conquest: 'Conquest',
  tribute: 'Tribute',
  takeOff: 'Campaign 3',
  probe: 'Campaign 3',
  edict: 'Leader card',
};

export function PlayCardSheet({ game, onClose, onPlay }: { game: GameState; onClose: () => void; onPlay: (g: GameState) => void }) {
  const [card, setCard] = useState<CardDef | 'custom' | null>(null);
  const cards = useMemo(() => deckCards(game), [game]);

  return (
    <Sheet title={card ? (card === 'custom' ? 'Other card' : card.name) : 'Play a card'} onClose={onClose} wide>
      {!card ? (
        <>
          <p className="small muted" style={{ marginTop: 0 }}>
            Pick the card you're playing from your hand of 3. Deck: {game.deckRemaining} card{game.deckRemaining === 1 ? '' : 's'} left before this draw.
          </p>
          <div className="card-grid">
            {cards.map((c) => {
              const built = c.structure && game.structures.includes(c.structure);
              const done = c.monument && game.monuments[c.monument] >= 2;
              return (
                <button key={c.id} className="card-btn" disabled={!!built} onClick={() => setCard(c)}>
                  <span className="k">
                    {KIND_LABEL[c.kind]}
                    {done ? ' · built' : ''}
                    {built ? ' · built (out of deck)' : ''}
                  </span>
                  <span className="t">{c.monument ? monumentName(c.monument, game.setup.variants[c.monument]) : c.name}</span>
                  <span className="row" style={{ gap: 6 }}>
                    <ResList list={c.gain} />
                    {c.cost ? (
                      <span className="tiny muted">
                        · pay <ResList list={c.cost} />
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
            <button className="card-btn" onClick={() => setCard('custom')}>
              <span className="k">Anything else</span>
              <span className="t">Other card</span>
              <span className="tiny muted">Skirmish, Strike Mission, Adapt and Learn…</span>
            </button>
          </div>
        </>
      ) : card === 'custom' ? (
        <CustomCard game={game} onBack={() => setCard(null)} onPlay={onPlay} />
      ) : (
        <CardPlay game={game} card={card} cards={cards} onBack={() => setCard(null)} onPlay={onPlay} />
      )}
    </Sheet>
  );
}

function Preview({ before, after }: { before: Resources; after: Resources }) {
  return (
    <div className="row small" style={{ gap: 14 }}>
      {RES.map((r) => (
        <span key={r} className="row" style={{ gap: 4 }}>
          <ResIcon r={r} />
          {before[r]} → <b className={after[r] < before[r] ? 'danger' : after[r] > before[r] ? 'ok' : ''}>{after[r]}</b>
        </span>
      ))}
    </div>
  );
}

function CardPlay({ game, card, cards, onBack, onPlay }: { game: GameState; card: CardDef; cards: CardDef[]; onBack: () => void; onPlay: (g: GameState) => void }) {
  const [mode, setMode] = useState<'gain' | 'action'>('gain');
  const groups = interchangeable(game);
  const mods = scenarioMods(game);

  // ---- gain state
  const [gainList, setGainList] = useState<Res[]>(card.gain);
  const [withBonus, setWithBonus] = useState(true);
  const [treason, setTreason] = useState<Res | null>(null);
  const [extraCard, setExtraCard] = useState<string>('');
  const novaV1 = game.monuments.novastage >= 2 && game.setup.variants.novastage === 'v1';
  const extra = cards.find((c) => c.id === extraCard);
  const fullGain = [...gainList, ...(extra?.gain ?? [])];
  const gainPreview = applyGain(game, addCost(toCost(fullGain), treason ? { [treason]: 1 } : {}), withBonus);

  function cycle(i: number) {
    const r = gainList[i];
    const g = groups.find((x) => x.includes(r));
    if (!g) return;
    const next = g[(g.indexOf(r) + 1) % g.length];
    setGainList(gainList.map((x, j) => (j === i ? next : x)));
  }

  // ---- action state
  const [discount, setDiscount] = useState<Res | null>(null);
  const [locRes, setLocRes] = useState<Res[]>([]);
  const [corruption, setCorruption] = useState<'none' | 'science' | 'military'>('none');
  const [cardCube, setCardCube] = useState(false);
  const [ludemPay, setLudemPay] = useState<Cost>({});
  const [ludemMode, setLudemMode] = useState(false);
  const [path, setPath] = useState<Cost>({});
  const [planetRes, setPlanetRes] = useState<Res | undefined>();
  const [planetVP, setPlanetVP] = useState(1);
  const [success, setSuccess] = useState(true);
  const [corrections, setCorrections] = useState<Cost>({});

  const fluxV2 = game.monuments.fluxway >= 2 && game.setup.variants.fluxway === 'v2';

  let action: { title: string; detail: string; choice: PlayChoice | null; reason?: string; payment?: Resources } = { title: '', detail: '', choice: null };

  if (card.kind === 'monument' && card.monument) {
    const m = card.monument;
    let cost = monumentActionCost(game, card);
    if (mods.monumentDiscount && discount && (cost[discount] ?? 0) > 0) cost = { ...cost, [discount]: (cost[discount] ?? 0) - 1 };
    const pay = planPayment(game.resources, cost, groups);
    const name = monumentName(m, game.setup.variants[m]);
    if (ludemMode) {
      const total = RES.reduce((n, r) => n + (ludemPay[r] ?? 0), 0);
      const ok = total === 3 && RES.every((r) => (ludemPay[r] ?? 0) <= game.resources[r]);
      const p = { industry: ludemPay.industry ?? 0, science: ludemPay.science ?? 0, military: ludemPay.military ?? 0 };
      action = {
        title: 'Add a cube to the scenario card',
        detail: `Pay 3 Resources (any mix) instead of building ${name}.`,
        choice: ok ? { mode: 'custom', delta: { industry: -p.industry, science: -p.science, military: -p.military }, label: `Ludem et Circenses: paid ${payText(p)} for a scenario card cube.` } : null,
        reason: ok ? undefined : 'Choose exactly 3 Resources you have.',
      };
    } else if (game.monuments[m] >= 2) {
      action = { title: `Add a cube to ${name}`, detail: '', choice: null, reason: `${name} is already complete.` };
    } else {
      action = {
        title: `Add a cube to ${name} (${game.monuments[m]}/2 → ${game.monuments[m] + 1}/2)`,
        detail: `Cost: ${costText(cost)}`,
        choice: pay ? { mode: 'monument', card, payment: pay } : null,
        reason: pay ? undefined : `You can't afford ${costText(cost)}.`,
        payment: pay ?? undefined,
      };
    }
  } else if (card.kind === 'structure' && card.structure) {
    const cost = structureActionCost(game, card);
    const pay = planPayment(game.resources, cost, groups);
    const def = structureDef(card.structure);
    action = {
      title: `Build ${def.name}`,
      detail: `Cost: ${costText(cost)}. Gives ${def.bonus ? `+2 ${RES_LABEL[def.bonus]} whenever you gain ${RES_LABEL[def.bonus]}` : `${def.vp} VP`}. The card leaves the deck.`,
      choice: !canBuildStructures(game) ? null : pay ? { mode: 'structure', card, payment: pay, scenarioCube: cardCube } : null,
      reason: !canBuildStructures(game) ? 'Commodorus (Plague) cannot build Structures.' : pay ? undefined : `You can't afford ${costText(cost)}.`,
      payment: pay ?? undefined,
    };
  } else if (card.kind === 'conquest') {
    const m = conquestCost(game);
    const pay = planPayment(game.resources, { military: m }, groups);
    const need = fluxV2 ? 2 : 1;
    const ready = locRes.length === need;
    action = {
      title: `Conquer a new location`,
      detail: `Cost: ${m} Military (${game.locations} cube${game.locations > 1 ? 's' : ''} on the map${game.setup.leader === 'starjan' ? ' +2 Starjan' : ''}).`,
      choice: pay && ready ? { mode: 'conquest', payment: pay, gained: locRes, withBonus } : null,
      reason: !pay ? `You need ${m} Military.` : !ready ? `Choose the Resource${need > 1 ? 's' : ''} you gain.` : undefined,
      payment: pay ?? undefined,
    };
  } else if (card.kind === 'tribute' && card.tribute) {
    const n = game.locations;
    let cube: Resources | undefined;
    if (mods.cardCubes === 'corruption' && corruption !== 'none') {
      cube = corruption === 'science' ? { industry: 0, science: 2, military: 0 } : { industry: 0, science: 0, military: 1 };
    }
    action = {
      title: `Call for Tribute: gain ${n} ${RES_LABEL[card.tribute]}`,
      detail: `1 ${RES_LABEL[card.tribute]} per controlled location (${n}).`,
      choice: { mode: 'tribute', res: card.tribute, withBonus, corruptionCube: cube },
    };
  } else if (card.kind === 'takeOff') {
    const c3 = game.c3 ?? { planet: 0, takeOffs: 0, probes: 0, planetVP: 0 };
    const toConstantius = c3.planet === 6;
    const p = { industry: path.industry ?? 0, science: path.science ?? 0, military: path.military ?? 0 };
    const afford = RES.every((r) => p[r] <= game.resources[r]);
    action = {
      title: toConstantius ? 'Take off to Constantius' : `Take off to the next planet (${c3.planet + 1})`,
      detail: toConstantius ? 'No cost and no Resource (final scenario only).' : 'Enter the cost printed on the path, and the planet you land on.',
      choice: c3.planet >= 7 ? null : afford ? { mode: 'takeOff', payment: toConstantius ? { industry: 0, science: 0, military: 0 } : p, gained: toConstantius ? undefined : planetRes, planetVP: toConstantius ? 0 : planetVP, withBonus } : null,
      reason: c3.planet >= 7 ? 'Already at Constantius.' : afford ? undefined : "You don't have those Resources.",
    };
  } else if (card.kind === 'probe') {
    const probes = game.c3?.probes ?? 0;
    const base: Cost = { military: 2 * probes };
    const total = addCost(base, corrections);
    const pay = planPayment(game.resources, total, groups);
    action = {
      title: 'Launch a probe toward Constantius',
      detail: `Cost: ${2 * probes} Military (2 per probe already landed), plus any trajectory corrections.`,
      choice: pay ? { mode: 'probe', payment: pay, success } : null,
      reason: pay ? undefined : `You can't afford ${costText(total)}.`,
      payment: pay ?? undefined,
    };
  } else if (card.kind === 'edict') {
    const ok = game.resources.military >= 1;
    action = {
      title: 'Edict: copy a card in the discard pile',
      detail: 'Pay 1 Military, then apply the copied effect with the board controls.',
      choice: ok ? { mode: 'custom', delta: { military: -1 }, label: 'Edict of Kallax Calla: paid 1 Military to copy a discarded card.' } : null,
      reason: ok ? undefined : 'You need 1 Military.',
    };
  }

  const preview = action.choice ? playTurn(game, action.choice, { endTurn: false }) : null;

  return (
    <div>
      <button className="btn small ghost" onClick={onBack}>
        ← Choose another card
      </button>
      <div style={{ marginTop: 12 }}>
        <Seg
          value={mode}
          onChange={setMode}
          options={[
            { v: 'gain', label: 'Gain Resources' },
            { v: 'action', label: 'Use the Action' },
          ]}
        />
      </div>

      {mode === 'gain' ? (
        <div className="stack" style={{ marginTop: 14 }}>
          <div className="row">
            <span className="icons lg">
              {gainList.map((r, i) => (
                <button key={i} className="chip" style={{ padding: '4px 8px' }} onClick={() => cycle(i)} title={groups.length ? 'Tap to swap (Novastage)' : undefined}>
                  <ResIcon r={r} />
                </button>
              ))}
            </span>
            {groups.length ? <span className="tiny muted">Novastage: tap an icon to swap it.</span> : null}
          </div>
          {novaV1 ? (
            <label className="field">
              <span>Novastage (Variant I): also gain from another card in hand</span>
              <select value={extraCard} onChange={(e) => setExtraCard(e.target.value)}>
                <option value="">— none —</option>
                {cards
                  .filter((c) => c.id !== card.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.gain.map((r) => r[0].toUpperCase()).join('')})
                    </option>
                  ))}
              </select>
            </label>
          ) : null}
          {game.setup.leader === 'cyberius' ? (
            <div>
              <div className="small">Treason Trials: remove this card from the game for +1 of its Resources?</div>
              <div className="chips" style={{ marginTop: 6 }}>
                <button className={`chip ${treason === null ? 'sel' : ''}`} onClick={() => setTreason(null)}>
                  Keep the card
                </button>
                {[...new Set(card.gain)].map((r) => (
                  <button key={r} className={`chip ${treason === r ? 'sel' : ''}`} onClick={() => setTreason(r)}>
                    Remove, +1 <ResIcon r={r} />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <label className="row small">
            <input type="checkbox" checked={withBonus} onChange={(e) => setWithBonus(e.target.checked)} /> Apply Structure bonuses
          </label>
          <div className="note cyan small">Result: {gainText(gainPreview)}</div>
          <Preview before={game.resources} after={gainPreview.resources} />
          <button
            className="btn primary big block"
            onClick={() => onPlay(playTurn(game, { mode: 'gain', gain: fullGain, withBonus, treason: treason ?? undefined, label: extra ? `${card.name} + ${extra.name}` : card.name }))}
          >
            Gain Resources & end turn
          </button>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 14 }}>
          <div>
            <b className="gold" style={{ fontFamily: 'var(--head)' }}>
              {action.title}
            </b>
            <div className="small muted">{action.detail}</div>
          </div>

          {card.kind === 'monument' && mods.monumentDiscount && !ludemMode ? (
            <div>
              <div className="small">From the Ashes: pay 1 less of…</div>
              <ResPicker value={discount ?? undefined} onChange={setDiscount} allowed={RES.filter((r) => (monumentActionCost(game, card)[r] ?? 0) > 0)} />
            </div>
          ) : null}

          {card.kind === 'monument' && card.monument === 'rssMars' && mods.cardCubes === 'ludem' ? (
            <div>
              <label className="row small">
                <input type="checkbox" checked={ludemMode} onChange={(e) => setLudemMode(e.target.checked)} /> Ludem et Circenses: pay 3 Resources to add a cube to the scenario card instead
              </label>
              {ludemMode ? <ResSteppers value={ludemPay} onChange={setLudemPay} max={game.resources} /> : null}
            </div>
          ) : null}

          {card.kind === 'structure' && mods.cardCubes === 'perCube1' ? (
            <label className="row small">
              <input type="checkbox" checked={cardCube} onChange={(e) => setCardCube(e.target.checked)} /> Also pay 2 Industry to add a cube to the scenario card (1 VP)
            </label>
          ) : null}

          {card.kind === 'conquest' ? (
            <div>
              <div className="small">Resource printed on the location you take{fluxV2 ? ' (Fluxway: choose 2)' : ''}:</div>
              <ResPicker value={locRes[0]} onChange={(r) => setLocRes(fluxV2 ? [r, locRes[1] ?? r] : [r])} />
              {fluxV2 ? (
                <div style={{ marginTop: 6 }}>
                  <ResPicker value={locRes[1]} onChange={(r) => setLocRes([locRes[0] ?? r, r])} />
                </div>
              ) : null}
            </div>
          ) : null}

          {card.kind === 'tribute' && mods.cardCubes === 'corruption' ? (
            <div>
              <div className="small">Corruption: also add a cube to the scenario card?</div>
              <Seg
                value={corruption}
                onChange={setCorruption}
                options={[
                  { v: 'none', label: 'No' },
                  { v: 'science', label: 'Pay 2 Science' },
                  { v: 'military', label: 'Pay 1 Military' },
                ]}
              />
            </div>
          ) : null}

          {card.kind === 'takeOff' && (game.c3?.planet ?? 0) < 6 ? (
            <div>
              <div className="small">Path cost</div>
              <ResSteppers value={path} onChange={setPath} max={game.resources} />
              <div className="small" style={{ marginTop: 8 }}>
                Planet's Resource
              </div>
              <ResPicker value={planetRes} onChange={setPlanetRes} />
              <div className="small" style={{ marginTop: 8 }}>
                VP printed next to the planet
              </div>
              <Seg value={planetVP} onChange={setPlanetVP} options={[0, 1, 2, 3].map((v) => ({ v, label: `${v} VP` }))} />
            </div>
          ) : null}

          {card.kind === 'probe' ? (
            <div>
              <div className="small">Trajectory corrections (1 Resource each), or 3 Resources for the no-flick variant:</div>
              <ResSteppers value={corrections} onChange={setCorrections} />
              <div style={{ marginTop: 8 }}>
                <Seg
                  value={success ? 'y' : 'n'}
                  onChange={(v) => setSuccess(v === 'y')}
                  options={[
                    { v: 'y', label: 'Landed on Constantius' },
                    { v: 'n', label: 'Missed' },
                  ]}
                />
              </div>
            </div>
          ) : null}

          {(card.kind === 'conquest' || card.kind === 'tribute' || card.kind === 'takeOff') && (
            <label className="row small">
              <input type="checkbox" checked={withBonus} onChange={(e) => setWithBonus(e.target.checked)} /> Apply Structure bonuses
            </label>
          )}

          {action.payment ? (
            <div className="small">
              You pay: <CostIcons cost={action.payment} />
            </div>
          ) : null}
          {action.reason ? <div className="note danger small">{action.reason}</div> : null}
          {preview ? <Preview before={game.resources} after={preview.resources} /> : null}
          <button className="btn primary big block" disabled={!action.choice} onClick={() => action.choice && onPlay(playTurn(game, action.choice))}>
            Do it & end turn
          </button>
          <p className="tiny muted center" style={{ margin: 0 }}>
            Can't pay for an Action? Play the card for its Resources instead.
          </p>
        </div>
      )}
    </div>
  );
}

function CustomCard({ game, onBack, onPlay }: { game: GameState; onBack: () => void; onPlay: (g: GameState) => void }) {
  const [name, setName] = useState('');
  const [gain, setGain] = useState<Cost>({});
  const [pay, setPay] = useState<Cost>({});
  const [withBonus, setWithBonus] = useState(true);
  const g = applyGain(game, gain, withBonus);
  const delta: Partial<Resources> = {};
  for (const r of RES) delta[r] = g.applied[r] - (pay[r] ?? 0);
  const label = `${name || 'Other card'}: ${[RES.some((r) => gain[r]) ? `gained ${gainText(g)}` : '', RES.some((r) => pay[r]) ? `paid ${costText(pay)}` : ''].filter(Boolean).join('; ') || 'no Resource change'}.`;
  return (
    <div className="stack">
      <button className="btn small ghost" onClick={onBack}>
        ← Choose another card
      </button>
      <label className="field">
        <span>Card name (for the log)</span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Skirmish: Fight" />
      </label>
      <div className="form-grid two">
        <div>
          <div className="gold small" style={{ fontFamily: 'var(--head)' }}>
            Gain
          </div>
          <ResSteppers value={gain} onChange={setGain} />
          <label className="row small">
            <input type="checkbox" checked={withBonus} onChange={(e) => setWithBonus(e.target.checked)} /> Apply Structure bonuses
          </label>
        </div>
        <div>
          <div className="gold small" style={{ fontFamily: 'var(--head)' }}>
            Pay
          </div>
          <ResSteppers value={pay} onChange={setPay} max={game.resources} />
        </div>
      </div>
      <button className="btn primary big block" onClick={() => onPlay(playTurn(game, { mode: 'custom', delta, label }))}>
        Apply & end turn
      </button>
      <p className="tiny muted center" style={{ margin: 0 }}>
        Map, Monument and invader changes can be made directly on the board.
      </p>
    </div>
  );
}
