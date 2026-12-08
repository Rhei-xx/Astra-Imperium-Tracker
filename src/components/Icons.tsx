import type { Res } from '../rules/types';

type P = { className?: string; title?: string };

const svg = (children: React.ReactNode, { className, title }: P, color?: string) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color ?? 'currentColor'} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
    {title ? <title>{title}</title> : null}
    {children}
  </svg>
);

export const IndustryIcon = (p: P) =>
  svg(
    <>
      <path d="M9 3.5 5.5 9l2 11.5h9L18.5 9 15 3.5z" />
      <path d="M5.5 9h13M9 3.5 10.5 9l1.5 11.5M15 3.5 13.5 9 12 20.5" />
    </>,
    p,
    'var(--industry)',
  );

export const ScienceIcon = (p: P) =>
  svg(
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" />
      <circle cx="12" cy="12" r="6.6" />
    </>,
    p,
    'var(--science)',
  );

export const MilitaryIcon = (p: P) =>
  svg(
    <>
      <path d="M5 21V3" />
      <path d="M5 4h13l-2.5 4L18 12H5" />
      <path d="M9 7.5l2 1.2 2-1.2" />
    </>,
    p,
    'var(--military)',
  );

export const VPIcon = (p: P) =>
  svg(
    <>
      <path d="M8.5 20c-3.6-1.8-5.5-5.2-5-9.5M15.5 20c3.6-1.8 5.5-5.2 5-9.5" />
      <path d="M4 8.5c1.2.2 2 1 2.2 2.2-1.2 0-2-.8-2.2-2.2zM4.5 13c1.3 0 2.3.8 2.5 2-1.3.1-2.3-.7-2.5-2zM7 17c1.2-.2 2.3.4 2.7 1.6-1.2.3-2.3-.3-2.7-1.6z" />
      <path d="M20 8.5c-1.2.2-2 1-2.2 2.2 1.2 0 2-.8 2.2-2.2zM19.5 13c-1.3 0-2.3.8-2.5 2 1.3.1 2.3-.7 2.5-2zM17 17c-1.2-.2-2.3.4-2.7 1.6 1.2.3 2.3-.3 2.7-1.6z" />
    </>,
    p,
    'var(--vp)',
  );

export const GlobeIcon = (p: P) =>
  svg(
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.4 3.6 5.2 3.6 8.5S14.5 18.1 12 20.5c-2.5-2.4-3.6-5.2-3.6-8.5S9.5 5.9 12 3.5z" />
    </>,
    p,
  );

export const PillarIcon = (p: P) =>
  svg(
    <>
      <path d="M4 6.5h16L12 3z" />
      <path d="M6 9h12M7 9v9M10.3 9v9M13.7 9v9M17 9v9M5 18h14M4 21h16" />
    </>,
    p,
  );

export const BricksIcon = (p: P) =>
  svg(
    <>
      <rect x="3" y="12" width="8" height="5" rx="0.6" />
      <rect x="13" y="12" width="8" height="5" rx="0.6" />
      <rect x="8" y="6" width="8" height="5" rx="0.6" />
    </>,
    p,
  );

export const CardsIcon = (p: P) =>
  svg(
    <>
      <rect x="7" y="3.5" width="11" height="15" rx="1.5" />
      <path d="M5 6.5v13a1.5 1.5 0 0 0 1.5 1.5H15" />
    </>,
    p,
  );

export const UndoIcon = (p: P) =>
  svg(
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>,
    p,
  );

export const SwordIcon = (p: P) =>
  svg(
    <>
      <path d="M14.5 4H20v5.5L9 20.5 3.5 15z" />
      <path d="M6 12.5 11.5 18M3 21l2.5-2.5" />
    </>,
    p,
  );

export const ShipIcon = (p: P) =>
  svg(
    <>
      <path d="M12 2.5c2.5 2.5 3.5 6 3.5 9.5v5h-7v-5c0-3.5 1-7 3.5-9.5z" />
      <path d="M8.5 13 5 16.5V19l3.5-1.5M15.5 13l3.5 3.5V19l-3.5-1.5M10 17v3.5M14 17v3.5" />
    </>,
    p,
  );

export const GameIcon = (p: P) =>
  svg(
    <>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
      <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" />
    </>,
    p,
  );

export const CampaignIcon = (p: P) =>
  svg(
    <>
      <path d="M4 20V5l5-2 6 2 5-2v15l-5 2-6-2z" />
      <path d="M9 3v15M15 5v15" />
    </>,
    p,
  );

export const HistoryIcon = (p: P) =>
  svg(
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
      <path d="M3.5 4v4h4M12 7.5V12l3 2" />
    </>,
    p,
  );

export const SettingsIcon = (p: P) =>
  svg(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>,
    p,
  );

export const CloseIcon = (p: P) => svg(<path d="M6 6l12 12M18 6 6 18" />, p);

export const ResIcon = ({ r, ...p }: P & { r: Res }) =>
  r === 'industry' ? <IndustryIcon {...p} /> : r === 'science' ? <ScienceIcon {...p} /> : <MilitaryIcon {...p} />;

export function ResList({ list, className }: { list: Res[]; className?: string }) {
  return (
    <span className={`icons ${className ?? ''}`}>
      {list.map((r, i) => (
        <ResIcon key={i} r={r} title={r} />
      ))}
    </span>
  );
}
