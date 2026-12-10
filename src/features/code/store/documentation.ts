import type { CauseId, EventCategory, EventI18n, PocusId, RhythmBranch, SessionStatus } from '../../../domain/types';
import { masterElapsedMs } from '../../../domain/timing';
import { clockNow } from '../../../shared/platform/clock';
import { haptic } from '../../../shared/platform/haptics';
import { keyed } from '../../../domain/i18n/enText';
import { mkEvent } from './events';
import type { CodeStore, Slice } from './types';

/** Documentation actions only belong to a code that exists (post-ROSC care still documents). */
export const canDocumentCode = (status: SessionStatus): boolean =>
  status === 'active' || status === 'paused' || status === 'rosc';

export const createDocumentationSlice: Slice<
  Pick<CodeStore, 'logEvent' | 'setRhythmBranch' | 'toggleCause' | 'togglePocus'>
> = (_set, _get, apply) => {
  const el = (s: CodeStore, at: number) => masterElapsedMs(s, at);

  return {
    logEvent: (category: EventCategory, label: string, detail?: string, i18n?: EventI18n) =>
      apply((s) => {
        if (!canDocumentCode(s.status)) return {};
        const at = clockNow();
        return { events: [...s.events, mkEvent(category, label, detail, at, el(s, at), i18n)] };
      }),

    setRhythmBranch: (branch: RhythmBranch) =>
      apply((s) => {
        if (s.rhythmBranch === branch) return {};
        if (s.status === 'rosc' || s.status === 'terminated') return {};
        const at = clockNow();
        haptic.confirm();
        if (s.status === 'idle') return { rhythmBranch: branch };
        const bEv = keyed('ev.branch', { branch: `@branch.${branch}` });
        return {
          rhythmBranch: branch,
          events: [
            ...s.events,
            mkEvent('rhythm', bEv.label, undefined, at, el(s, at), bEv.i18n),
          ],
        };
      }),

    toggleCause: (id: CauseId) =>
      apply((s) => {
        if (!canDocumentCode(s.status)) return {};
        const next = { ...s.causes, [id]: !s.causes[id] };
        const at = clockNow();
        if (s.causes[id]) {
          // Unticking is recorded, not erased, so the timeline stays an honest audit trail.
          const offEv = keyed('ev.causeOff', { cause: `@cause.${id}.label` });
          return {
            causes: next,
            events: [...s.events, mkEvent('cause', offEv.label, undefined, at, el(s, at), offEv.i18n)],
          };
        }
        haptic.warn();
        const onEv = keyed('ev.causeOn', { cause: `@cause.${id}.label` }, `cause.${id}.action`);
        return {
          causes: next,
          events: [
            ...s.events,
            mkEvent('cause', onEv.label, onEv.detail, at, el(s, at), onEv.i18n),
          ],
        };
      }),

    togglePocus: (id: PocusId) =>
      apply((s) => {
        if (!canDocumentCode(s.status)) return {};
        const next = { ...s.pocus, [id]: !s.pocus[id] };
        const at = clockNow();
        if (s.pocus[id]) {
          const offEv = keyed('ev.pocusOff', { item: `@pocus.${id}.label` });
          return {
            pocus: next,
            events: [...s.events, mkEvent('pocus', offEv.label, undefined, at, el(s, at), offEv.i18n)],
          };
        }
        haptic.confirm();
        const onEv = keyed('ev.pocusOn', { item: `@pocus.${id}.label` }, `pocus.${id}.meaning`);
        return {
          pocus: next,
          events: [...s.events, mkEvent('pocus', onEv.label, onEv.detail, at, el(s, at), onEv.i18n)],
        };
      }),
  };
};
