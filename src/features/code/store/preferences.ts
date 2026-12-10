import type { CodeStore, Slice } from './types';

export const createPreferencesSlice: Slice<
  Pick<CodeStore, 'setMetronome' | 'setSetting' | 'setTraining' | 'setVoided'>
> = (_set, _get, apply) => ({
  setMetronome: (patch) => apply((s) => ({ metronome: { ...s.metronome, ...patch } })),

  setSetting: (patch) => apply((s) => ({ settings: { ...s.settings, ...patch } })),

  setTraining: (on) => apply(() => ({ training: on })),
  setVoided: (on) => apply(() => ({ voided: on })),
});
