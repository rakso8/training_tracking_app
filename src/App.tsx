import { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar.tsx';
import { TabBar, type Tab } from './components/TabBar.tsx';
import { Toaster } from './components/Toaster.tsx';
import { TopBar } from './components/TopBar.tsx';
import { useHasData } from './data/hooks.ts';
import { EditProvider, useEditMode } from './lib/edit.tsx';
import { mustInstall } from './lib/install.ts';
import { useWide } from './lib/layout.ts';
import { ArScreen } from './screens/ArScreen.tsx';
import { FramstegScreen } from './screens/FramstegScreen.tsx';
import { IdagScreen } from './screens/IdagScreen.tsx';
import { ImportFlow } from './screens/ImportFlow.tsx';
import { InstallGate } from './screens/InstallGate.tsx';
import { ManadScreen } from './screens/ManadScreen.tsx';
import { SettingsSheet } from './screens/SettingsSheet.tsx';
import { VeckaScreen } from './screens/VeckaScreen.tsx';
import { Welcome } from './screens/Welcome.tsx';

export function App() {
  const [gate, setGate] = useState(mustInstall);
  if (gate) return <InstallGate onContinue={() => setGate(false)} />;
  return (
    <EditProvider>
      <Shell />
    </EditProvider>
  );
}

function Shell() {
  const { computer, canEdit } = useEditMode();
  const wide = useWide();
  const hasData = useHasData();
  // A computer opens on Månad (and Idag only exists while editing is unlocked); the phone opens on Idag.
  const [tab, setTab] = useState<Tab>(computer ? 'manad' : 'idag');
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => { if (!canEdit && tab === 'idag') setTab('manad'); }, [canEdit, tab]);

  const select = (t: Tab) => {
    if (t === tab) window.scrollTo({ top: 0, behavior: 'smooth' });
    else { setTab(t); window.scrollTo(0, 0); }
  };

  const screen = (
    <>
      {tab === 'idag' && <IdagScreen />}
      {tab === 'vecka' && <VeckaScreen />}
      {tab === 'manad' && <ManadScreen />}
      {tab === 'framsteg' && <FramstegScreen />}
      {tab === 'ar' && <ArScreen />}
    </>
  );

  let body = null;
  if (hasData === undefined) body = null; // first read of the database
  else if (computer && !hasData) body = <Welcome />;
  else if (wide) {
    body = (
      <div className="d-app">
        <Sidebar active={tab} onSelect={select} showIdag={canEdit} onSettings={() => setSettingsOpen(true)} />
        <div className="d-main">
          {computer && <TopBar />}
          <main key={tab}>{screen}</main>
        </div>
      </div>
    );
  } else {
    body = (
      <>
        {computer && <TopBar narrow onSettings={() => setSettingsOpen(true)} />}
        <main>{screen}</main>
        <TabBar active={tab} onSelect={select} showIdag={canEdit} />
      </>
    );
  }

  return (
    <>
      {body}
      <ImportFlow />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toaster />
    </>
  );
}
