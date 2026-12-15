import { useState } from 'react';
import { TabBar, type Tab } from './components/TabBar.tsx';
import { Toaster } from './components/Toaster.tsx';
import { mustInstall } from './lib/install.ts';
import { IdagScreen } from './screens/IdagScreen.tsx';
import { InstallGate } from './screens/InstallGate.tsx';
import { Placeholder } from './screens/Placeholder.tsx';
import { VeckaScreen } from './screens/VeckaScreen.tsx';

export function App() {
  const [gate, setGate] = useState(mustInstall);
  const [tab, setTab] = useState<Tab>('idag');

  if (gate) return <InstallGate onContinue={() => setGate(false)} />;

  const select = (t: Tab) => {
    if (t === tab) window.scrollTo({ top: 0, behavior: 'smooth' });
    else { setTab(t); window.scrollTo(0, 0); }
  };

  return (
    <>
      <main>
        {tab === 'idag' && <IdagScreen />}
        {tab === 'vecka' && <VeckaScreen />}
        {(tab === 'manad' || tab === 'framsteg' || tab === 'ar') && <Placeholder tab={tab} />}
      </main>
      <TabBar active={tab} onSelect={select} />
      <Toaster />
    </>
  );
}
