import type { CSSProperties } from 'react';
import type { Day, SessionType } from '../data/types.ts';
import { Icon } from './Icon.tsx';

/** CSS variables for a session type's color token, e.g. "hantel" → var(--hantel), var(--on-hantel), var(--hantel-ink). */
export function typeVars(t: SessionType): CSSProperties {
  return {
    '--c': `var(--${t.color})`,
    '--c-on': `var(--on-${t.color}, var(--on-accent))`,
    '--c-ink': `var(--${t.color}-ink, var(--${t.color}))`,
  } as CSSProperties;
}

interface TileProps {
  day: Day | undefined;
  types: SessionType[];
  today: boolean;
  future: boolean;
  /** PC week tiles: 56 px. */
  lg?: boolean;
}

/** A day's state: type color(s), Vila (moon), Borta (stripes), not logged (outline), future (empty). */
export function DayTile({ day, types, today, future, lg }: TileProps) {
  const cls = ['tile'];
  if (lg) cls.push('lg');
  const k = lg ? 1.25 : 1;
  if (today) cls.push('today');
  const style: CSSProperties = {};
  let content = null;

  const dayTypes = (day?.sessionTypes ?? [])
    .map((id) => types.find((t) => t.id === id))
    .filter((t): t is SessionType => !!t)
    .sort((a, b) => a.order - b.order);

  if (day?.status === 'training' && dayTypes.length === 1) {
    const t = dayTypes[0];
    style.background = `var(--${t.color})`;
    style.color = `var(--on-${t.color})`;
    content = <Icon name={t.icon} size={18 * k} stroke={t.icon === 'bike' ? 1.7 : 1.9} />;
  } else if (day?.status === 'training' && dayTypes.length >= 2) {
    const [a, b] = dayTypes;
    style.background = `linear-gradient(135deg, var(--${a.color}) 50%, var(--${b.color}) 50%)`;
    content = (
      <>
        <span className="corner-a" style={{ color: `var(--on-${a.color})` }}><Icon name={a.icon} size={13 * k} stroke={2} /></span>
        <span className="corner-b" style={{ color: `var(--on-${b.color})` }}><Icon name={b.icon} size={13 * k} stroke={1.9} /></span>
      </>
    );
  } else if (day?.status === 'training') {
    cls.push('unlogged');
    content = <span className="pip" />;
  } else if (day?.status === 'rest') {
    cls.push('rest');
    content = <Icon name="moon" size={17 * k} stroke={1.8} />;
  } else if (day?.status === 'away') {
    cls.push('away');
  } else if (!future) {
    cls.push('unlogged');
  }

  return <div className={cls.join(' ')} style={style}>{content}</div>;
}

export function dayStateLabel(day: Day | undefined, types: SessionType[], future: boolean): string {
  if (future) return 'kommande';
  if (!day || day.status === 'unlogged') return 'ej loggad';
  if (day.status === 'rest') return 'vila';
  if (day.status === 'away') return 'borta';
  const names = day.sessionTypes.map((id) => types.find((t) => t.id === id)?.name).filter(Boolean);
  return names.length ? names.join(' och ') : 'träning';
}
