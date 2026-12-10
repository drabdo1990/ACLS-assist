/**
 * Save status — the in-memory session keeps working when storage fails, so the UI must be able to say
 * "not saved" instead of letting the clinician assume the latest state is durable.
 *
 * Lives in the platform layer so history and outbox can report a failed write without importing the
 * session writer. `engine/persistence.ts` re-exports the public helpers for its existing callers.
 */
let saveOk = true;
const saveListeners = new Set<() => void>();

export const getSaveOk = (): boolean => saveOk;

export function subscribeSaveStatus(fn: () => void): () => void {
  saveListeners.add(fn);
  return () => {
    saveListeners.delete(fn);
  };
}

/** Internal: called by the writers after a successful or failed flush. */
export function setSaveOk(ok: boolean): void {
  if (ok === saveOk) return;
  saveOk = ok;
  saveListeners.forEach((fn) => fn());
}

/** Lets other storage writers (history) surface a failure through the same NOT SAVED chip. */
export function reportSaveStatus(ok: boolean): void {
  setSaveOk(ok);
}
