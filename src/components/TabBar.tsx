import { Icon } from './Icon.tsx';

export type Tab = 'idag' | 'vecka' | 'manad' | 'framsteg' | 'ar';

export const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'idag', label: 'Idag', icon: 'sun' },
  { id: 'vecka', label: 'Vecka', icon: 'week' },
  { id: 'manad', label: 'Månad', icon: 'cal' },
  { id: 'framsteg', label: 'Framsteg', icon: 'chart' },
  { id: 'ar', label: 'År', icon: 'bars' },
];

export function TabBar({ active, onSelect, showIdag = true }: { active: Tab; onSelect: (t: Tab) => void; showIdag?: boolean }) {
  return (
    <nav className="tabbar" aria-label="Flikar">
      {TABS.filter((t) => showIdag || t.id !== 'idag').map((t) => (
        <button
          key={t.id}
          className="tab"
          aria-current={t.id === active ? 'page' : undefined}
          onPointerDown={() => onSelect(t.id)}
          onClick={(e) => { if (e.detail === 0) onSelect(t.id); /* keyboard; touch/mouse select on press */ }}
        >
          <Icon name={t.icon} size={25} stroke={t.id === active ? 2.2 : 1.8} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
