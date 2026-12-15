/** Starts the "Läs in backup" flow from anywhere (Inställningar, Uppdatera, the unlock prompt, the welcome screen). */
type Request = { onDone?: () => void };
const listeners = new Set<(r: Request) => void>();

export function requestImport(r: Request = {}) {
  listeners.forEach((l) => l(r));
}

export function onImportRequest(l: (r: Request) => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
