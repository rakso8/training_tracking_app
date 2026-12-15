import { Icon } from './Icon.tsx';
import { TABS, type Tab } from './TabBar.tsx';

/** Wide windows: the left sidebar instead of the bottom tab bar. Idag only while editing is possible. */
export function Sidebar({ active, onSelect, showIdag, onSettings }: {
  active: Tab; onSelect: (t: Tab) => void; showIdag: boolean; onSettings: () => void;
}) {
  const item = (t: (typeof TABS)[number]) => (
    <button key={t.id} className="nav press" aria-current={t.id === active ? 'page' : undefined} onClick={() => onSelect(t.id)}>
      <Icon name={t.icon} size={20} stroke={t.id === active ? 2.1 : 1.8} />
      <span>{t.label}</span>
    </button>
  );
  return (
    <aside className="side" aria-label="Meny">
      <div className="brand"><span className="appico"><Icon name="dumbbell" size={17} stroke={2} /></span>Träning</div>
      <nav className="side-nav">
        {showIdag && <>{item(TABS[0])}<div className="div" /></>}
        {TABS.slice(1).map(item)}
      </nav>
      <div className="fillv" />
      <button className="nav press" onClick={onSettings}>
        <Icon name="sliders" size={20} stroke={1.8} />
        <span>Inställningar</span>
      </button>
    </aside>
  );
}
