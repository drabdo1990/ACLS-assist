import { ClipboardList, FlaskConical, GraduationCap, Pause, Play, Radio, RotateCcw, ShieldAlert, Siren } from 'lucide-react';
import { useCodeStore } from './store';
import { Button } from '../../shared/ui/Button';
import { HoldButton } from '../../shared/ui/HoldButton';
import { PopulationToggle } from './PopulationToggle';
import { WeightCard } from './WeightCard';
import { useT } from '../../shared/ui/useT';

/**
 * Primary code lifecycle controls. Interventions elsewhere are one tap; lifecycle
 * transitions that are unsafe to trigger by accident (ROSC, end code, new session)
 * are press-and-hold.
 */
export function Controls({ onEnd, onOpenLab }: { onEnd: () => void; onOpenLab?: () => void }) {
  const { t } = useT();
  const status = useCodeStore((s) => s.status);
  const population = useCodeStore((s) => s.population);
  const startCode = useCodeStore((s) => s.startCode);
  const startSimulation = useCodeStore((s) => s.startSimulation);
  const pauseCode = useCodeStore((s) => s.pauseCode);
  const resumeCode = useCodeStore((s) => s.resumeCode);
  const declareRosc = useCodeStore((s) => s.declareRosc);
  const terminateCode = useCodeStore((s) => s.terminateCode);
  const reArrest = useCodeStore((s) => s.reArrest);
  const reset = useCodeStore((s) => s.reset);

  if (status === 'idle') {
    return (
      <div className="flex flex-col gap-2">
        <PopulationToggle />
        {population === 'pediatric' ? <WeightCard /> : null}
        <Button
          variant="crit"
          icon={Siren}
          label={t('hud.ctrl.startCode')}
          sub={t('hud.ctrl.startCodeSub')}
          onClick={startCode}
          className="animate-ping-crit"
        />
        <Button
          variant="ghost"
          icon={FlaskConical}
          label={t('hud.ctrl.startSim')}
          sub={t('hud.ctrl.startSimSub')}
          onClick={startSimulation}
        />
        {onOpenLab ? <Button variant="ghost" icon={GraduationCap} label={t('lab.title')} onClick={onOpenLab} /> : null}
      </div>
    );
  }

  if (status === 'terminated') {
    return (
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="cyber"
          icon={ClipboardList}
          label={t('hud.ctrl.reviewCode')}
          sub={t('hud.ctrl.reviewCodeSub')}
          onClick={onEnd}
        />
        <HoldButton
          variant="ghost"
          size="lg"
          icon={RotateCcw}
          label={t('hud.ctrl.newCode')}
          sub={t('hud.ctrl.newCodeSub')}
          durationMs={2500}
          onComplete={reset}
        />
      </div>
    );
  }

  if (status === 'rosc') {
    return (
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="crit"
          icon={Siren}
          label={t('hud.ctrl.rearrest')}
          sub={t('hud.ctrl.rearrestSub')}
          onClick={reArrest}
        />
        <Button
          variant="cyber"
          icon={ClipboardList}
          label={t('hud.ctrl.reviewCode')}
          sub={t('hud.ctrl.reviewCodeSub')}
          onClick={onEnd}
        />
      </div>
    );
  }

  // active | paused
  return (
    <div className="grid grid-cols-2 gap-2">
      {status === 'active' ? (
        <Button variant="warn" icon={Pause} label={t('hud.ctrl.pause')} onClick={pauseCode} />
      ) : (
        <Button variant="cyber" icon={Play} label={t('hud.ctrl.resume')} onClick={resumeCode} />
      )}
      <HoldButton
        variant="good"
        size="lg"
        icon={Radio}
        label={t('hud.ctrl.rosc')}
        durationMs={1200}
        onComplete={declareRosc}
      />
      <HoldButton
        variant="ghost"
        size="lg"
        icon={ShieldAlert}
        label={t('hud.ctrl.end')}
        sub={t('hud.ctrl.endSub')}
        durationMs={2000}
        onComplete={() => {
          terminateCode();
          onEnd();
        }}
        className="col-span-2"
      />
    </div>
  );
}
