import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icon.tsx';
import { formatNumber, parseDecimal } from '../lib/format.ts';

interface StepperProps {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  max?: number;
  label: string;
  unit?: string;
  compact?: boolean;
  decimals?: boolean;
}

/** Joined [ − | value | + ] control. The value can also be typed. */
export function Stepper({ value, onChange, step, min = 0, max = 9999, label, unit, compact, decimals }: StepperProps) {
  const [text, setText] = useState<string | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 10) / 10));
  const commit = () => {
    if (text != null) {
      const n = parseDecimal(text);
      if (n != null) onChange(clamp(decimals ? n : Math.round(n)));
    }
    setText(null);
  };
  return (
    <span className={compact ? 'stepper compact' : 'stepper'}>
      <button className="press" onClick={() => onChange(clamp(value - step))} aria-label={`Minska ${label}`} disabled={value <= min}>
        <Icon name="minus" size={17} stroke={1.8} />
      </button>
      <i />
      <input
        aria-label={label}
        inputMode={decimals ? 'decimal' : 'numeric'}
        value={text ?? formatNumber(value)}
        onFocus={(e) => { setText(formatNumber(value)); requestAnimationFrame(() => e.target.select()); }}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
      />
      {unit && <span className="unit">{unit}</span>}
      <i />
      <button className="press" onClick={() => onChange(clamp(value + step))} aria-label={`Öka ${label}`} disabled={value >= max}>
        <Icon name="plus" size={17} stroke={1.8} />
      </button>
    </span>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

export function Segmented<T extends string>({ options, value, onChange, className = 'seg' }: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={className} role="group">
      {options.map((o) => (
        <button key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Text area that saves itself shortly after typing stops, on blur, and when it goes away. */
export function AutoSaveNote({ value, onSave, placeholder, label }: {
  value: string;
  onSave: (text: string) => void;
  placeholder: string;
  label: string;
}) {
  const [text, setText] = useState(value);
  const [dirty, setDirty] = useState(false);

  useEffect(() => { if (!dirty) setText(value); }, [value, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => { onSave(text); setDirty(false); }, 500);
    return () => clearTimeout(t);
  }, [text, dirty, onSave]);

  // Flush unsaved text when the note goes away (tab switch, sheet closed).
  const latest = useRef({ text, dirty, onSave });
  useLayoutEffect(() => { latest.current = { text, dirty, onSave }; });
  useEffect(() => () => { const l = latest.current; if (l.dirty) l.onSave(l.text); }, []);

  return (
    <textarea
      className="note"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      rows={1}
      onChange={(e) => { setText(e.target.value); setDirty(true); }}
      onBlur={() => { if (dirty) { onSave(text); setDirty(false); } }}
    />
  );
}
