import type { CodeEvent } from '../../../domain/types';
import {
  AIRWAY_EVENT_PREFIX,
  BRANCH_EVENT_PREFIX,
  RHYTHM_CHECK_PREFIX,
  airwayFromEvents,
  branchFromEvents,
} from '../../../domain/eventQueries';
import { CAUSES } from '../../../domain/content/causes';
import { POCUS_ITEMS } from '../../../domain/content/pocus';
import type { CodeStore, Slice } from './types';

const CAUSE_UNCHECK_PREFIX = 'Cause unchecked — ';
const POCUS_UNCHECK_PREFIX = 'POCUS unchecked — ';

/**
 * Lifecycle and time-based events are never quick-undone: undo cannot restore the
 * cycle timer or the arrest clock, so a partial undo would leave log and state disagreeing.
 */
export function isUndoable(e: CodeEvent): boolean {
  if (e.category === 'system' || e.category === 'cpr' || e.category === 'rosc' || e.category === 'cycle') return false;
  if (e.category === 'rhythm' && e.label.startsWith(RHYTHM_CHECK_PREFIX)) return false;
  return true;
}

export const createUndoSlice: Slice<Pick<CodeStore, 'undoLastEvent'>> = (_set, _get, apply) => ({
  undoLastEvent: () =>
    apply((s) => {
      if (s.events.length === 0) return {};
      const last = s.events[s.events.length - 1];
      // Lifecycle and cycle/rhythm-check events are never quick-undone (see isUndoable).
      if (!isUndoable(last)) return {};
      const events = s.events.slice(0, -1);
      const isDrug = (prefix: string) => last.category === 'drug' && last.label.startsWith(prefix);
      const patch: Partial<CodeStore> = { events };

      if (isDrug('Epinephrine') && s.epi.length) patch.epi = s.epi.slice(0, -1);
      if (isDrug('Amiodarone') && s.amio.length) patch.amio = s.amio.slice(0, -1);
      if (isDrug('Lidocaine') && s.lido.length) patch.lido = s.lido.slice(0, -1);
      if (last.category === 'shock' && s.shocks.length) patch.shocks = s.shocks.slice(0, -1);

      if (last.category === 'airway') {
        // Undoing a placement un-places it; undoing an un-mark restores it.
        const placed = !last.label.startsWith(AIRWAY_EVENT_PREFIX);
        patch.airwayPlaced = placed;
        patch.airwayType = placed ? airwayFromEvents(events) : null;
      }
      if (last.category === 'rhythm' && last.label.startsWith(BRANCH_EVENT_PREFIX)) {
        patch.rhythmBranch = branchFromEvents(events);
      }
      if (last.category === 'cause') {
        // Undoing a check un-checks it; undoing an un-check restores it.
        const wasUncheck = last.label.startsWith(CAUSE_UNCHECK_PREFIX);
        const cause = CAUSES.find((c) => last.label.endsWith(c.label));
        if (cause) patch.causes = { ...s.causes, [cause.id]: wasUncheck };
      }
      if (last.category === 'pocus') {
        const wasUncheck = last.label.startsWith(POCUS_UNCHECK_PREFIX);
        const item = POCUS_ITEMS.find((p) => last.label.endsWith(p.label));
        if (item) patch.pocus = { ...s.pocus, [item.id]: wasUncheck };
      }
      return patch;
    }),
});
