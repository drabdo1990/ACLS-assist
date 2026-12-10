import type { ShockEvent } from '../../../domain/types';
import type { Population } from '../../../domain/content/profiles';
import { masterElapsedMs } from '../../../domain/timing';
import { clockNow } from '../../../shared/platform/clock';
import { playConfirm } from '../../../shared/platform/audio';
import { haptic } from '../../../shared/platform/haptics';
import { keyed } from '../../../domain/i18n/enText';
import { waveformFor } from '../../../domain/content/calc';
import { profileFor } from '../../../domain/content/profiles';
import { amioEvent, epiEvent, lidoEvent, magEvent } from '../../../domain/doseEvents';
import { DEFAULT_WEIGHT_KG } from '../persistence';
import { isRepeatTap, mkEvent, weightEvent } from './events';
import type { CodeStore, Slice } from './types';

/** Drugs, shocks and airway changes belong to a running arrest; after ROSC the team re-arrests first. */
const canLogIntervention = (status: CodeStore['status']): boolean => status === 'active' || status === 'paused';

export const createInterventionsSlice: Slice<
  Pick<
    CodeStore,
    | 'setPopulation'
    | 'setPediatricWeight'
    | 'administerEpi'
    | 'deliverShock'
    | 'setAntiarrhythmic'
    | 'administerAntiarrhythmic'
    | 'administerAmiodarone'
    | 'administerLidocaine'
    | 'administerMagnesium'
    | 'markAirwayPlaced'
    | 'setWeight'
  >
> = (_set, get, apply) => {
  const el = (s: CodeStore, at: number) => masterElapsedMs(s, at);

  return {
    setPopulation: (p: Population) =>
      apply((s) => {
        if (s.status !== 'idle' || s.population === p) return {};
        return {
          population: p,
          // Switching population resets the weight: adult falls back to the 70 kg default,
          // pediatric starts with "Set weight".
          weightKg: p === 'pediatric' ? null : DEFAULT_WEIGHT_KG,
          weightSource: null,
          ageMonths: null,
        };
      }),

    setPediatricWeight: (kg, source, ageMonths = null) =>
      apply((s) => {
        if (s.population !== 'pediatric' || s.status === 'terminated') return {};
        if (!Number.isFinite(kg) || kg < 0.5 || kg > 150) return {};
        const kgR = Math.round(kg * 10) / 10;
        const age =
          source === 'estimated' && ageMonths != null && Number.isInteger(ageMonths) && ageMonths >= 0 && ageMonths <= 216
            ? ageMonths
            : null;
        if (s.status === 'idle') {
          return { weightKg: kgR, weightSource: source, ageMonths: age };
        }
        const corrected = s.events.some(
          (e) => e.label.startsWith('Weight set — ') || e.label.startsWith('Weight corrected — '),
        );
        const ev = weightEvent(corrected, kgR, source, age);
        const at = clockNow();
        return {
          weightKg: kgR,
          weightSource: source,
          ageMonths: age,
          events: [...s.events, mkEvent('system', ev.label, ev.detail, at, el(s, at), ev.i18n)],
        };
      }),

    administerEpi: () => {
      if (isRepeatTap(get().epi.at(-1)?.at, clockNow())) return;
      apply((s) => {
        if (!canLogIntervention(s.status)) return {};
        const at = clockNow();
        const t = el(s, at);
        const n = s.epi.length + 1;
        playConfirm();
        haptic.confirm();
        // kg only reaches the text when a weight exists (pediatric) or as the adult default.
        const epiEv = epiEvent(s.population, profileFor(s.population).epinephrine(s.weightKg, n - 1), n, s.weightKg ?? DEFAULT_WEIGHT_KG);
        return {
          epi: [...s.epi, { at, t, label: epiEv.label, mg: epiEv.mg }],
          events: [
            ...s.events,
            mkEvent('drug', epiEv.label, epiEv.detail, at, t, epiEv.i18n),
          ],
        };
      });
    },

    deliverShock: (joules, perKg, waveformOverride) => {
      if (isRepeatTap(get().shocks.at(-1)?.at, clockNow())) return;
      apply((s) => {
        if (!canLogIntervention(s.status)) return {};
        const at = clockNow();
        const t = el(s, at);
        const n = s.shocks.length + 1;
        const waveform = waveformOverride ?? waveformFor(joules);
        const shockable = s.rhythmBranch !== 'nonshockable';
        const shock: ShockEvent = { at, t, joules, shockable, waveform, ...(perKg != null ? { perKg } : {}) };
        haptic.confirm();
        const shockEv = keyed(
          'ev.shock',
          { n, joules, waveform: `@waveform.${waveform}` },
          shockable ? undefined : 'ev.shock.nonshockable',
        );
        return {
          shocks: [...s.shocks, shock],
          events: [
            ...s.events,
            mkEvent('shock', shockEv.label, shockEv.detail, at, t, shockEv.i18n),
          ],
        };
      });
    },

    setAntiarrhythmic: (drug) => apply((s) => (s.status === 'terminated' ? {} : { antiarrhythmic: drug })),

    administerAntiarrhythmic: () => {
      if (get().antiarrhythmic === 'lidocaine') get().administerLidocaine();
      else get().administerAmiodarone();
    },

    administerAmiodarone: () => {
      if (isRepeatTap(get().amio.at(-1)?.at, clockNow())) return;
      apply((s) => {
        if (!canLogIntervention(s.status)) return {};
        const at = clockNow();
        const t = el(s, at);
        const count = s.amio.length;
        playConfirm();
        haptic.confirm();
        const amioEv = amioEvent(profileFor(s.population).amiodarone(s.weightKg, count, s.amio.map((x) => x.mg ?? 0)), count);
        return {
          amio: [...s.amio, { at, t, label: amioEv.label, mg: amioEv.mg }],
          events: [
            ...s.events,
            mkEvent('drug', amioEv.label, amioEv.detail, at, t, amioEv.i18n),
          ],
        };
      });
    },

    administerLidocaine: () => {
      if (isRepeatTap(get().lido.at(-1)?.at, clockNow())) return;
      apply((s) => {
        if (!canLogIntervention(s.status)) return {};
        const at = clockNow();
        const t = el(s, at);
        playConfirm();
        haptic.confirm();
        const dose = profileFor(s.population).lidocaine(s.weightKg, s.lido.length, s.lido.map((x) => x.mg ?? 0));
        const lidoEv = lidoEvent(s.population, dose, s.lido.length + 1, s.weightKg ?? DEFAULT_WEIGHT_KG);
        return {
          lido: [...s.lido, { at, t, label: lidoEv.label, mg: lidoEv.mg }],
          events: [
            ...s.events,
            mkEvent('drug', lidoEv.label, lidoEv.detail, at, t, lidoEv.i18n),
          ],
        };
      });
    },

    administerMagnesium: () => {
      // Magnesium keeps no dose list, so compare with the last logged event.
      const last = get().events.at(-1);
      if (last?.category === 'drug' && last.label.startsWith('Magnesium') && isRepeatTap(last.at, clockNow())) return;
      apply((s) => {
        if (!canLogIntervention(s.status)) return {};
        const at = clockNow();
        playConfirm();
        haptic.confirm();
        const magEv = magEvent(s.population, profileFor(s.population).magnesium(s.weightKg));
        return {
          events: [...s.events, mkEvent('drug', magEv.label, magEv.detail, at, el(s, at), magEv.i18n)],
        };
      });
    },

    markAirwayPlaced: (type = 'ETT') =>
      apply((s) => {
        if (!canLogIntervention(s.status)) return {};
        const at = clockNow();
        // "Placed" replaces the ETT/SGA pair in the same spot, so a gloved double-tap would un-place it at once.
        const lastEv = s.events.at(-1);
        if (lastEv?.category === 'airway' && isRepeatTap(lastEv.at, at)) return {};
        haptic.confirm();
        if (s.airwayPlaced) {
          const offEv = keyed('ev.airwayOff', undefined, 'ev.airwayOff.detail');
          return {
            airwayPlaced: false,
            airwayType: null,
            events: [
              ...s.events,
              mkEvent('airway', offEv.label, offEv.detail, at, el(s, at), offEv.i18n),
            ],
          };
        }
        const onEv = keyed('ev.airway', { airway: `@airway.${type}` }, 'ev.airway.detail');
        return {
          airwayPlaced: true,
          airwayType: type,
          events: [
            ...s.events,
            mkEvent('airway', onEv.label, onEv.detail, at, el(s, at), onEv.i18n),
          ],
        };
      }),

    setWeight: (kg) =>
      apply((s) => {
        // Adult-only slider; pediatric weight goes through setPediatricWeight. A terminated
        // code's dosing weight is part of the saved audit record, so it cannot change after.
        if (s.population === 'pediatric' || s.status === 'terminated') return {};
        const clamped = Math.max(30, Math.min(250, Math.round(kg)));
        return { weightKg: clamped };
      }),
  };
};
