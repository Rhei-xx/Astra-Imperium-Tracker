import { useMemo, useState } from 'react';
import { RANKS, VARIANT_LABEL, invaderDef, leaderDef, monumentName } from '../data/game';
import { CAMPAIGNS, scenarioById, scenarioTitle } from '../data/scenarios';
import { reputation } from '../rules/campaign';
import { MONUMENT_IDS } from '../rules/types';
import { useStore } from '../store/store';
import { VPIcon } from '../components/Icons';
import { Panel, Seg, fmtDate } from '../components/ui';

export function HistoryTab() {
  const history = useStore((s) => s.history);
  const campaigns = useStore((s) => s.campaigns);
  const del = useStore((s) => s.deleteHistory);
  const [filter, setFilter] = useState<'all' | 'standard' | 'campaign'>('all');
  const [open, setOpen] = useState<string | null>(null);

  const list = history.filter((h) => filter === 'all' || h.mode === filter);
  const stats = useMemo(() => {
    const finished = list.filter((h) => !h.lost);
    const vps = list.map((h) => h.vp);
    const avg = vps.length ? vps.reduce((a, b) => a + b, 0) / vps.length : 0;
    const best = vps.length ? Math.max(...vps) : 0;
    const camp = list.filter((h) => h.mode === 'campaign');
    const wins = camp.filter((h) => h.won).length;
    const ranks = RANKS.map((r) => ({ ...r, n: finished.filter((h) => h.rank === r.name).length }));
    return { games: list.length, avg, best, losses: list.filter((h) => h.lost).length, wins, campGames: camp.length, ranks };
  }, [list]);
  const maxRank = Math.max(1, ...stats.ranks.map((r) => r.n));
  const epics = campaigns.filter((c) => c.kind === 'epic' && c.status === 'finished');

  return (
    <div>
      <div className="hero">
        <h1>History</h1>
        <div className="laurel-line" />
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Seg
          value={filter}
          onChange={setFilter}
          options={[
            { v: 'all', label: 'All' },
            { v: 'standard', label: 'Standard' },
            { v: 'campaign', label: 'Campaign' },
          ]}
        />
      </div>

      <Panel title="Stats" gold>
        <div className="tiles">
          <div className="tile">
            <b>{stats.games}</b>
            <span>Games</span>
          </div>
          <div className="tile">
            <b className="ok">{stats.avg.toFixed(1)}</b>
            <span>Average VP</span>
          </div>
          <div className="tile">
            <b className="ok">{stats.best}</b>
            <span>Best VP</span>
          </div>
          <div className="tile">
            <b className="danger">{stats.losses}</b>
            <span>Rome fell / lost</span>
          </div>
          {stats.campGames ? (
            <div className="tile">
              <b>
                {stats.wins}/{stats.campGames}
              </b>
              <span>Scenarios won</span>
            </div>
          ) : null}
        </div>
        <div className="bars" style={{ marginTop: 14 }}>
          {[...stats.ranks].reverse().map((r) => (
            <div className="bar" key={r.name}>
              <span style={{ color: r.color, fontFamily: 'var(--head)', fontSize: 13 }}>{r.name}</span>
              <span className="b">
                <i style={{ width: `${(r.n / maxRank) * 100}%`, background: r.color }} />
              </span>
              <span className="small">{r.n}</span>
            </div>
          ))}
        </div>
      </Panel>

      {epics.length ? (
        <Panel title="Epic campaign table">
          <table className="breakdown">
            <tbody>
              {epics.map((e) => (
                <tr key={e.id}>
                  <td>
                    {fmtDate(e.createdAt)} · {e.difficulty}
                    {e.leader !== 'none' ? ` · ${leaderDef(e.leader).name}` : ''}
                    <div className="tiny muted">{e.results.map((r) => `C${r.campaign} ${r.rep > 0 ? '+' : ''}${r.rep}`).join(' · ')}</div>
                  </td>
                  <td className={reputation(e) >= 0 ? 'ok' : 'danger'}>{reputation(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}

      <Panel title="Games">
        {list.length === 0 ? <p className="muted center" style={{ margin: 0 }}>No finished games yet.</p> : null}
        {list.map((h) => {
          const sc = scenarioById(h.scenarioId);
          const rank = RANKS.find((r) => r.name === h.rank);
          const isOpen = open === h.id;
          return (
            <div key={h.id} className="list-card">
              <button className="row between" style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => setOpen(isOpen ? null : h.id)}>
                <span>
                  <span className="tiny muted">{fmtDate(h.date)}</span>
                  <br />
                  <b style={{ fontFamily: 'var(--head)' }}>{sc ? `${scenarioTitle(sc)}` : 'Standard game'}</b>
                  <span className="tiny muted">
                    {sc ? ` · C${sc.campaign} ${CAMPAIGNS[sc.campaign].name} · ${h.difficulty}` : ''}
                    {h.leader !== 'none' ? ` · ${leaderDef(h.leader).name}` : ''}
                    {h.invader !== 'standard' ? ` · ${invaderDef(h.invader).name}` : ''}
                  </span>
                </span>
                <span className="center">
                  <span className="row nowrap" style={{ gap: 4, color: 'var(--vp)', fontFamily: 'var(--head)', fontSize: 22, fontWeight: 700 }}>
                    <VPIcon className="" />
                    {h.vp}
                  </span>
                  <span className="tiny" style={{ color: rank?.color, fontFamily: 'var(--head)' }}>
                    {h.lost ? 'Defeat' : h.rank}
                  </span>
                  {h.mode === 'campaign' ? <span className={`tiny ${h.won ? 'ok' : 'danger'}`}> {h.won ? '✓ won' : '✗ lost'}</span> : null}
                </span>
              </button>
              {isOpen ? (
                <div style={{ marginTop: 10 }}>
                  <table className="breakdown">
                    <tbody>
                      {h.lines.map((l, i) => (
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
                  <div className="tiny muted" style={{ marginTop: 8 }}>
                    Monuments: {MONUMENT_IDS.map((m) => `${monumentName(m, h.variants[m])} (${VARIANT_LABEL[h.variants[m]]})`).join(', ')}
                  </div>
                  {h.lostReason ? <div className="small danger">{h.lostReason}</div> : null}
                  {h.notes ? <div className="note small" style={{ marginTop: 8 }}>{h.notes}</div> : null}
                  <button className="btn danger small" style={{ marginTop: 10 }} onClick={() => confirm('Delete this game from history?') && del(h.id)}>
                    Delete
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </Panel>
    </div>
  );
}
