import type { CodeEvent, DoseEvent, RhythmBranch, RhythmLoop, SessionStatus } from '../../../domain/types';
import type { MessageKey } from '../../../domain/i18n/en';
import { masterElapsedMs } from '../../../domain/timing';
import { clockNow } from '../../../shared/platform/clock';
import { playChime, playClose } from '../../../shared/platform/audio';
import { haptic } from '../../../shared/platform/haptics';
import { keyed } from '../../../domain/i18n/enText';
import { clearPersisted, DEFAULT_WEIGHT_KG, emptySession } from '../persistence';
import { mkEvent, pauseDelta, populationStartEvent } from './events';
import type { CodeStore, Slice } from './types';

/** Total epinephrine in mg. */
export function totalEpiMg(epi: DoseEvent[]): number {
  return Math.round(epi.reduce((sum, d) => sum + (d.mg ?? 0), 0) * 100) / 100;
}

/** Branch a logged rhythm check implies; `Pulse` implies none. */
const RHYTHM_BRANCH: Record<RhythmLoop, RhythmBranch | null> = {
  VF: 'shockable',
  pVT: 'shockable',
  PEA: 'nonshockable',
  Asystole: 'nonshockable',
  Pulse: null,
};

/** A finished-code screen may clear the session; a running code may not. */
export const canResetSession = (status: SessionStatus): boolean => status === 'rosc' || status === 'terminated';

export const createLifecycleSlice: Slice<
  Pick<
    CodeStore,
    | 'tick'
    | 'dismissRestored'
    | 'startCode'
    | 'startSimulation'
    | 'pauseCode'
    | 'resumeCode'
    | 'resetCycle'
    | 'declareRosc'
    | 'terminateCode'
    | 'reArrest'
    | 'reset'
  >
> = (set, get, apply) => {
  const el = (s: CodeStore, at: number) => masterElapsedMs(s, at);

  return {
    tick: (now) => set({ now }),
    dismissRestored: () => apply(() => ({ restored: false, staleAgeMs: null })),

    startCode: () =>
      apply((s) => {
        if (s.status !== 'idle') return {};
        const at = clockNow();
        const ev1 = keyed('ev.start', undefined, 'ev.start.detail');
        const ev2 = keyed('ev.compressions', undefined, 'ev.compressions.detail');
        const events: CodeEvent[] = [...s.events];
        // A branch preselected on the idle screen becomes part of the audit trail at activation.
        if (s.rhythmBranch) {
          const bEv = keyed('ev.branch', { branch: `@branch.${s.rhythmBranch}` });
          events.push(mkEvent('rhythm', bEv.label, undefined, at, 0, bEv.i18n));
        }
        // The population event opens the pediatric audit trail; adult keeps today's two events.
        if (s.population === 'pediatric') {
          const pop = populationStartEvent(s.weightKg, s.weightSource, s.ageMonths);
          if (pop) events.push(mkEvent('system', pop.label, pop.detail, at, 0, pop.i18n));
        }
        events.push(mkEvent('system', ev1.label, ev1.detail, at, 0, ev1.i18n));
        events.push(mkEvent('cpr', ev2.label, ev2.detail, at, 0, ev2.i18n));
        return {
          status: 'active' as SessionStatus,
          startedAt: at,
          pausedAt: null,
          pausedAccumMs: 0,
          endedAt: null,
          roscAccumMs: 0,
          cycleStartedAt: at,
          cyclePausedAccumMs: 0,
          cycleIndex: 1,
          events,
        };
      }),

    // shortcut: reuses the training flag, so a simulation has no scenario identity and an enrolled device can still upload a training row; upgrade when the app must own the protocol or isolate uploads.
    startSimulation: () => {
      if (get().status !== 'idle') return;
      get().setTraining(true);
      get().startCode();
    },

    pauseCode: () =>
      apply((s) => {
        if (s.status !== 'active') return {};
        const at = clockNow();
        const ev = keyed('ev.pause');
        return {
          status: 'paused' as SessionStatus,
          pausedAt: at,
          events: [...s.events, mkEvent('system', ev.label, undefined, at, el(s, at), ev.i18n)],
        };
      }),

    resumeCode: () =>
      apply((s) => {
        if (s.status !== 'paused') return {};
        const at = clockNow();
        const delta = pauseDelta(s.pausedAt, at);
        const ev = keyed('ev.resume');
        return {
          status: 'active' as SessionStatus,
          pausedAt: null,
          pausedAccumMs: s.pausedAccumMs + delta,
          cyclePausedAccumMs: s.cycleStartedAt != null ? s.cyclePausedAccumMs + delta : 0,
          events: [...s.events, mkEvent('system', ev.label, undefined, at, el(s, at), ev.i18n)],
        };
      }),

    resetCycle: (rhythm) =>
      apply((s) => {
        if (s.status !== 'active' && s.status !== 'paused') return {};
        const at = clockNow();
        const ref = s.pausedAt ?? at;
        const completed = s.cycleIndex;
        const t = el(s, at);
        const cycleEv = keyed(
          'ev.cycle',
          { n: completed },
          rhythm ? 'ev.cycle.detailRhythm' : 'ev.cycle.detail',
          rhythm ? { rhythm: `@rhythm.${rhythm}` } : undefined,
        );
        const events: CodeEvent[] = [
          ...s.events,
          mkEvent('cycle', cycleEv.label, cycleEv.detail, at, t, cycleEv.i18n),
        ];
        if (rhythm) {
          const rEv = keyed('ev.rhythmCheck', { rhythm: `@rhythm.${rhythm}` });
          events.push(mkEvent('rhythm', rEv.label, undefined, at, t, rEv.i18n));
        }
        // Keep the algorithm branch in step with the rhythm just logged. The branch event is
        // appended last so a mis-tapped rhythm can be corrected with Undo.
        const branch = rhythm ? RHYTHM_BRANCH[rhythm] : null;
        const branchPatch: Partial<CodeStore> = {};
        if (branch && branch !== s.rhythmBranch) {
          const bEv = keyed('ev.branch', { branch: `@branch.${branch}` });
          events.push(mkEvent('rhythm', bEv.label, undefined, at, t, bEv.i18n));
          branchPatch.rhythmBranch = branch;
        }
        return {
          cycleStartedAt: ref,
          cyclePausedAccumMs: 0,
          cycleIndex: completed + 1,
          events,
          ...branchPatch,
        };
      }),

    declareRosc: () =>
      apply((s) => {
        if (s.status !== 'active' && s.status !== 'paused') return {};
        const at = clockNow();
        const t = el(s, at);
        playChime();
        haptic.rosc();
        const closesPause = s.status === 'paused' && s.pausedAt != null;
        // An unweighted pediatric dose has no mg: with some known the sum is a lower bound, with none it is unknown.
        const epiDetailKey: MessageKey = s.epi.some((d) => d.mg == null)
          ? s.epi.every((d) => d.mg == null)
            ? 'ev.rosc.detail.epiUnknown'
            : 'ev.rosc.detail.epiPartial'
          : 'ev.rosc.detail';
        const roscEv = keyed('ev.rosc', undefined, epiDetailKey, {
          durationMs: t,
          shocks: s.shocks.length,
          epiMg: totalEpiMg(s.epi),
        });
        return {
          status: 'rosc' as SessionStatus,
          endedAt: at,
          pausedAt: s.pausedAt ?? at, // freezes the 2-min cycle
          pausedAccumMs: closesPause ? s.pausedAccumMs + pauseDelta(s.pausedAt, at) : s.pausedAccumMs,
          metronome: { ...s.metronome, on: false },
          events: [
            ...s.events,
            mkEvent('rosc', roscEv.label, roscEv.detail, at, t, roscEv.i18n),
          ],
        };
      }),

    terminateCode: () =>
      apply((s) => {
        if (s.status === 'idle' || s.status === 'terminated') return {};
        const at = clockNow();
        const t = el(s, at);
        playClose();
        const closesPause = s.status === 'paused' && s.pausedAt != null;
        const endEv = keyed('ev.end', undefined, 'ev.end.detail', { durationMs: t });
        return {
          status: 'terminated' as SessionStatus,
          endedAt: s.status === 'rosc' ? s.endedAt : at,
          pausedAt: s.pausedAt ?? at,
          pausedAccumMs: closesPause ? s.pausedAccumMs + pauseDelta(s.pausedAt, at) : s.pausedAccumMs,
          metronome: { ...s.metronome, on: false },
          events: [
            ...s.events,
            mkEvent('system', endEv.label, endEv.detail, at, t, endEv.i18n),
          ],
        };
      }),

    reArrest: () =>
      apply((s) => {
        if (s.status !== 'rosc') return {};
        const at = clockNow();
        const roscDelta = s.endedAt != null ? Math.max(0, at - s.endedAt) : 0;
        const reEv = keyed('ev.rearrest', undefined, 'ev.resume');
        return {
          status: 'active' as SessionStatus,
          pausedAt: null,
          endedAt: null,
          roscAccumMs: s.roscAccumMs + roscDelta,
          cycleStartedAt: at,
          cyclePausedAccumMs: 0,
          cycleIndex: s.cycleIndex + 1,
          events: [...s.events, mkEvent('system', reEv.label, reEv.detail, at, el(s, at), reEv.i18n)],
        };
      }),

    reset: () => {
      clearPersisted();
      // New code: the population choice survives (it is a device-level choice); the weight
      // resets per population (adult default 70, pediatric "Set weight").
      set((s) => {
        const peds = s.population === 'pediatric';
        return {
          ...emptySession(),
          population: s.population,
          weightKg: peds ? null : DEFAULT_WEIGHT_KG,
          now: clockNow(),
          rev: 0,
          restored: false,
          staleAgeMs: null,
        };
      });
    },
  };
};
