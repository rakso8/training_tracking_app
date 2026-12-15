import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { requestPersistentStorage } from './data/repo.ts';
import { syncThemeColor } from './lib/themeColor.ts';
import './theme/colors.css';
import './theme/app.css';

syncThemeColor();
requestPersistentStorage();
// Lets :active press states show instantly on iOS.
document.addEventListener('touchstart', () => {}, { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
