import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import { useWide } from '../lib/layout.ts';

export function Chevrons({ onPrev, onNext, canPrev = true, canNext = true, what }: {
  onPrev: () => void; onNext: () => void; canPrev?: boolean; canNext?: boolean; what: string;
}) {
  return (
    <div className="h-chev">
      <button className="h-btn sm press" aria-label={`Föregående ${what}`} disabled={!canPrev} onClick={onPrev}>
        <Icon name="chevL" size={16} stroke={1.9} />
      </button>
      <button className="h-btn sm press" aria-label={`Nästa ${what}`} disabled={!canNext} onClick={onNext}>
        <Icon name="chevR" size={16} stroke={1.9} />
      </button>
    </div>
  );
}

export interface Stat { v: ReactNode; s: ReactNode; label?: string }

/** Key numbers as columns split by thin lines: under the title on the phone, beside it on the PC. */
export function Stats({ items }: { items: Stat[] }) {
  const wide = useWide();
  return (
    <div className={wide ? 'dstats' : 'hstats'}>
      {items.map((x, i) => (
        <div key={i} aria-label={x.label}>
          <div className="v">{x.v}</div>
          <div className="s">{x.s}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * The light gray header band. Phone: title row, then `phone` content below.
 * Wide: title and ‹ › on the left, `wide` content (key numbers) on the right.
 */
export function ScreenHeader({ title, sub, chev, phone, wide: wideRight, before }: {
  title: ReactNode; sub: ReactNode; chev?: ReactNode; phone?: ReactNode; wide?: ReactNode; before?: ReactNode;
}) {
  const wide = useWide();
  if (wide) {
    return (
      <header className="header d-head">
        <div className="d-titlerow">
          <div><h1 className="h-title">{title}</h1><div className="h-sub">{sub}</div></div>
          {chev}
        </div>
        {wideRight}
      </header>
    );
  }
  return (
    <header className="header">
      {before}
      <div className="h-in">
        <div className="h-top">
          <div><h1 className="h-title">{title}</h1><div className="h-sub">{sub}</div></div>
          {chev}
        </div>
        {phone}
      </div>
    </header>
  );
}
