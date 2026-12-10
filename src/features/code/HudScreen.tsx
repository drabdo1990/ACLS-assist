import { HeartPulse } from 'lucide-react';
import { useCodeStore } from './store';
import { MasterClock } from './MasterClock';
import { Controls } from './Controls';
import { CyclePanel } from './CyclePanel';
import { MetronomeCard } from './MetronomeCard';
import { RhythmBranch } from './RhythmBranch';
import { InterventionGrid } from './InterventionGrid';
import { roscBannerSubKey } from './populationText';

import { useT } from '../../shared/ui/useT';

/** Screen 1 — the ACLS command HUD. */
export function HudScreen({ onEnd, onOpenCauses, onOpenLab }: { onEnd: () => void; onOpenCauses: () => void; onOpenLab: () => void }) {
  const { t } = useT();
  const status = useCodeStore((s) => s.status);
  const population = useCodeStore((s) => s.population);

  return (
    <div className="flex flex-col gap-3">
      <div className="surface-card rounded-2xl border border-line/90 p-3.5 backdrop-blur-sm">
        <MasterClock />
        <div className="mt-3">
          <Controls onEnd={onEnd} onOpenLab={onOpenLab} />
        </div>
      </div>

      {status === 'rosc' ? (
        <button
          type="button"
          onClick={onOpenCauses}
          className="touch-hit flex min-h-[64px] items-center gap-3 rounded-2xl border border-good bg-good/15 px-4 text-start text-good active:scale-[0.98]"
        >
          <HeartPulse className="h-7 w-7 shrink-0" />
          <span>
            <span className="block text-lg font-bold leading-tight">{t('hud.roscBanner.title')}</span>
            <span className="block text-xs opacity-80">{t(roscBannerSubKey(population))}</span>
          </span>
        </button>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <CyclePanel />
        <div className="flex flex-col gap-3">
          <RhythmBranch />
          <MetronomeCard />
        </div>
      </div>

      <InterventionGrid />
    </div>
  );
}
