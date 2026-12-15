import { createContext, useContext, useState, type ReactNode } from 'react';
import { IS_COMPUTER } from './install.ts';

/**
 * View mode follows the device, not the window width: a computer opens locked and edits only
 * after Redigera is switched on (until it is switched off or the app is closed). Phones always edit.
 */
interface EditMode {
  computer: boolean;
  unlocked: boolean;
  canEdit: boolean;
  setUnlocked: (v: boolean) => void;
}

const Ctx = createContext<EditMode>({ computer: false, unlocked: true, canEdit: true, setUnlocked: () => {} });

export function EditProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const value: EditMode = { computer: IS_COMPUTER, unlocked, canEdit: !IS_COMPUTER || unlocked, setUnlocked };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useEditMode = () => useContext(Ctx);
