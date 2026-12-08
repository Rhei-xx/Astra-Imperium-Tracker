import { useRef, useState } from 'react';
import { getAppData, useStore, type AppData } from '../store/store';
import { connect, disconnect, forcePull, forcePush, setAuto, syncNow, useSync } from '../store/sync';
import { Panel, timeAgo } from '../components/ui';

export function SettingsTab() {
  const sync = useSync();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceData = useStore((s) => s.replaceData);
  const connected = !!sync.meta.token && !!sync.meta.gistId;

  async function doConnect() {
    setBusy(true);
    setMsg('');
    try {
      await connect(token.trim());
      setToken('');
    } catch {
      /* status message shown below */
    } finally {
      setBusy(false);
    }
  }

  function exportFile() {
    const blob = new Blob([JSON.stringify({ app: 'astra-imperium-tracker', exportedAt: new Date().toISOString(), ...getAppData() }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `astra-imperium-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importFile(f: File) {
    try {
      const data = JSON.parse(await f.text()) as AppData;
      if (!Array.isArray(data.history) || !Array.isArray(data.campaigns)) throw new Error('Not a tracker backup file.');
      if (!confirm(`Replace everything on this device with the backup (${data.history.length} games, ${data.campaigns.length} campaigns)?`)) return;
      replaceData({ activeGame: data.activeGame ?? null, campaigns: data.campaigns, history: data.history, tombstones: data.tombstones ?? [] });
      setMsg('Backup restored.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not read that file.');
    }
  }

  return (
    <div>
      <div className="hero">
        <h1>Settings</h1>
        <div className="laurel-line" />
      </div>

      <Panel title="Sync between devices" gold>
        {connected ? (
          <div className="stack">
            <div className="row between">
              <div>
                <div>
                  Connected as <b>{sync.meta.login}</b>
                </div>
                <div className="small muted">
                  Last sync {timeAgo(sync.meta.lastSyncAt)}
                  {sync.meta.remoteDevice ? ` · last saved from ${sync.meta.remoteDevice}` : ''}
                </div>
              </div>
              <span className={`sync-dot ${sync.status}`}>
                <i /> {sync.status}
              </span>
            </div>
            {sync.message ? <div className={`note ${sync.status === 'error' || sync.status === 'conflict' ? 'danger' : 'cyan'} small`}>{sync.message}</div> : null}
            <label className="row small">
              <input type="checkbox" checked={sync.meta.auto} onChange={(e) => setAuto(e.target.checked)} /> Sync automatically (a few seconds after each change, and when the app opens)
            </label>
            <div className="row">
              <button className="btn cyan" onClick={() => void syncNow()}>
                Sync now
              </button>
              <button className="btn small ghost" onClick={() => confirm("Overwrite the cloud copy with this device's data?") && void forcePush()}>
                Push this device → cloud
              </button>
              <button className="btn small ghost" onClick={() => confirm('Replace this device’s data with the cloud copy?') && void forcePull()}>
                Pull cloud → this device
              </button>
            </div>
            <button className="btn danger small" onClick={() => confirm('Disconnect sync on this device? Your data stays here and in the Gist.') && disconnect()}>
              Disconnect this device
            </button>
          </div>
        ) : (
          <div className="stack">
            <p className="small" style={{ marginTop: 0 }}>
              Your games are saved on this device. To use them on your phone, iPad and computer, connect a GitHub token. The tracker keeps its data in a <b>secret Gist</b> in your GitHub
              account, and every device signed in with a token finds the same Gist.
            </p>
            <ol className="small" style={{ paddingLeft: 20 }}>
              <li>
                Open{' '}
                <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
                  GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token
                </a>
                .
              </li>
              <li>
                Name it "Astra tracker" and set an expiration. Under <b>Permissions → Account permissions</b>, set <b>Gists</b> to <b>Read and write</b>. Nothing else is needed.
              </li>
              <li>Generate it, copy the token, and paste it below. Do the same paste on each device (or create one token per device).</li>
            </ol>
            <p className="tiny muted">
              A classic token with only the <code>gist</code> scope also works. The token is stored only in this browser and is sent only to api.github.com.
            </p>
            <label className="field">
              <span>GitHub token</span>
              <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" />
            </label>
            <button className="btn primary block" disabled={!token.trim() || busy} onClick={doConnect}>
              {busy ? 'Connecting…' : 'Connect & sync'}
            </button>
            {sync.status === 'error' && sync.message ? <div className="note danger small">{sync.message}</div> : null}
          </div>
        )}
      </Panel>

      <Panel title="Backup">
        <p className="small" style={{ marginTop: 0 }}>
          Download everything (game in progress, campaigns, history) as a file, or restore one. Handy without sync, or before trying something risky.
        </p>
        <div className="row">
          <button className="btn" onClick={exportFile}>
            Download backup
          </button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>
            Restore from file
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && void importFile(e.target.files[0])} />
        </div>
        {msg ? <div className="note cyan small" style={{ marginTop: 10 }}>{msg}</div> : null}
      </Panel>

      <Panel title="Install on your devices">
        <ul className="plain small">
          <li>
            <b>iPhone / iPad (Safari):</b> tap Share → <i>Add to Home Screen</i>. It opens full-screen and works offline.
          </li>
          <li>
            <b>Android (Chrome):</b> menu ⋮ → <i>Install app</i>.
          </li>
          <li>
            <b>Computer (Chrome / Edge):</b> click the install icon in the address bar, or just bookmark the page.
          </li>
        </ul>
      </Panel>

      <Panel title="About">
        <p className="small" style={{ marginTop: 0 }}>
          An unofficial, fan-made companion for <i>Astra Imperium</i>, the solo game by Raphael Rochedix (Best with 1 Games). You need your own copy of the game to play. This tracker only records
          your progress and does the bookkeeping.
        </p>
        <button
          className="btn danger small"
          onClick={() => {
            if (confirm(connected ? 'Erase ALL games, campaigns and history? Sync is on, so your other devices will be cleared too.' : 'Erase ALL games, campaigns and history on this device?')) {
              replaceData({ activeGame: null, campaigns: [], history: [], tombstones: [] });
            }
          }}
        >
          Erase all data
        </button>
      </Panel>
    </div>
  );
}
