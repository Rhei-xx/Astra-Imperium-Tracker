import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { scoreGame } from './rules/scoring';
import type { GameState } from './rules/types';
import { useStore, type Tab } from './store/store';
import { resolveConflict, useSync } from './store/sync';
import { CampaignIcon, GameIcon, HistoryIcon, SettingsIcon, UndoIcon } from './components/Icons';
import { Sheet, timeAgo } from './components/ui';
import { CampaignTab } from './views/CampaignTab';
import { GameTab } from './views/GameTab';
import { HistoryTab } from './views/HistoryTab';
import { SettingsTab } from './views/SettingsTab';

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'game', label: 'Game', icon: <GameIcon /> },
  { id: 'campaign', label: 'Campaign', icon: <CampaignIcon /> },
  { id: 'history', label: 'History', icon: <HistoryIcon /> },
  { id: 'settings', label: 'Settings', icon: <SettingsIcon /> },
];

function readTab(): Tab {
  const h = window.location.hash.replace('#', '') as Tab;
  return TABS.some((t) => t.id === h) ? h : 'game';
}

export default function App() {
  const [tab, setTab] = useState<Tab>(readTab);
  const sync = useSync();
  const undoLen = useStore((s) => s.undo.length);
  const undo = useStore((s) => s.undoGame);
  const hasGame = useStore((s) => !!s.activeGame);

  useEffect(() => {
    const on = () => setTab(readTab());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const go = (t: Tab) => {
    if (window.location.hash !== `#${t}`) window.location.hash = t;
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const nav = (cls: string) => (
    <nav className={`tabs ${cls}`} aria-label="Main">
      {TABS.map((t) => (
        <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
          {t.icon}
          {t.label}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          ASTRA IMPERIUM
          <small>TRACKER</small>
        </div>
        <div className="spacer" />
        {nav('top-tabs')}
        <button className={`sync-dot ${sync.status}`} onClick={() => go('settings')} title={sync.message || `Sync: ${sync.status}`}>
          <i />
          <span className="tiny">{sync.status === 'off' ? 'Local' : sync.status === 'idle' ? 'Synced' : sync.status === 'syncing' ? 'Syncing' : sync.status === 'offline' ? 'Offline' : sync.status === 'conflict' ? 'Conflict' : 'Sync error'}</span>
        </button>
      </header>

      <main>
        {tab === 'game' && <GameTab go={go} />}
        {tab === 'campaign' && <CampaignTab go={go} />}
        {tab === 'history' && <HistoryTab />}
        {tab === 'settings' && <SettingsTab />}
      </main>

      {tab === 'game' && hasGame && undoLen > 0 ? (
        <button className="fab-undo" onClick={undo} aria-label="Undo last change">
          <UndoIcon /> Undo
        </button>
      ) : null}

      {nav('bottom-tabs')}
      <ConflictDialog />
      <UpdatePrompt />
    </div>
  );
}

function describe(g: GameState | null) {
  if (!g) return 'No game in progress (finished or abandoned)';
  const s = scoreGame(g);
  return `Round ${g.round}, turn ${g.turn + 1} · ${s.total} VP · changed ${timeAgo(g.updatedAt)}`;
}

function ConflictDialog() {
  const conflict = useSync((s) => s.conflict);
  if (!conflict) return null;
  return (
    <Sheet title="Which game should continue?" onClose={() => undefined}>
      <p className="small" style={{ marginTop: 0 }}>
        The game in progress was changed on this device and on {conflict.remoteDevice} since they last synced. Campaigns and history have been merged. Pick the game to keep.
      </p>
      <button className="choice" onClick={() => void resolveConflict('local')}>
        <b>This device</b>
        <div className="small muted">{describe(conflict.local)}</div>
      </button>
      <button className="choice" onClick={() => void resolveConflict('remote')}>
        <b>{conflict.remoteDevice}</b>
        <div className="small muted">{describe(conflict.remote)}</div>
      </button>
    </Sheet>
  );
}

function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="toast" role="status">
      <span className="small">A new version of the tracker is ready.</span>
      <button className="btn small cyan" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
      <button className="btn small ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
    </div>
  );
}
