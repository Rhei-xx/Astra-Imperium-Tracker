import { useEffect, type ReactNode } from 'react';
import { RES_LABEL } from '../data/game';
import type { Cost, Res, Resources } from '../rules/types';
import { RES } from '../rules/types';
import { CloseIcon, ResIcon } from './Icons';

export function Panel({ title, gold, right, children, className }: { title?: ReactNode; gold?: boolean; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${title ? '' : 'plain'} ${className ?? ''}`}>
      {title ? <div className={`tab ${gold ? 'gold' : ''}`}>{title}</div> : null}
      {right ? <div className="tab-right">{right}</div> : null}
      {children}
    </section>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string }) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Decrease ${label ?? ''}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <span className="v" aria-live="polite">
        {value}
      </span>
      <button type="button" aria-label={`Increase ${label ?? ''}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </span>
  );
}

export function Sheet({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" style={wide ? { maxWidth: 920 } : undefined} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <span className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={o.v === value} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </span>
  );
}

export function ResPicker({ value, onChange, allowed = RES }: { value?: Res; onChange: (r: Res) => void; allowed?: Res[] }) {
  return (
    <div className="chips">
      {allowed.map((r) => (
        <button key={r} type="button" className={`chip ${value === r ? 'sel' : ''}`} onClick={() => onChange(r)}>
          <ResIcon r={r} /> {RES_LABEL[r]}
        </button>
      ))}
    </div>
  );
}

/** Steppers for choosing a set of resources (e.g. a custom payment). */
export function ResSteppers({ value, onChange, max }: { value: Cost; onChange: (c: Cost) => void; max?: Partial<Resources> }) {
  return (
    <div>
      {RES.map((r) => (
        <div className="stat-row" key={r}>
          <span className="label">
            <ResIcon r={r} /> {RES_LABEL[r]}
          </span>
          <Stepper label={RES_LABEL[r]} value={value[r] ?? 0} max={max?.[r] ?? 20} onChange={(v) => onChange({ ...value, [r]: v })} />
        </div>
      ))}
    </div>
  );
}

export function CostIcons({ cost }: { cost: Cost }) {
  const list: Res[] = [];
  for (const r of RES) for (let i = 0; i < (cost[r] ?? 0); i++) list.push(r);
  if (!list.length) return <span className="muted">free</span>;
  return (
    <span className="icons">
      {list.map((r, i) => (
        <ResIcon key={i} r={r} title={r} />
      ))}
    </span>
  );
}

export function fmtDate(t: number): string {
  return new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function timeAgo(t?: number): string {
  if (!t) return 'never';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return fmtDate(t);
}
