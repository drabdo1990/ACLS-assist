import { useEffect } from 'react';
import { Button } from '../../shared/ui/Button';
import { HoldButton } from '../../shared/ui/HoldButton';
import { Panel } from '../../shared/ui/Panel';
import { useT } from '../../shared/ui/useT';
import type { MessageKey } from '../../domain/i18n/en';
import { formatClock } from '../../domain/timing';
import { releaseWakeLock, requestWakeLock } from '../../shared/platform/wakeLock';
import { caseWeight } from './domain/caseView';
import { runView, type RunViewAction } from './runView';
import { useLabStore } from './store';
import { useRunClock } from './useRunClock';

/** Live run screen: stage card, clinical & team tick rows, and Back / Next / End. Keeps the screen awake. */
export function Runner() {
  const { t } = useT();
  const run = useLabStore((s) => s.run);
  const toggle = useLabStore((s) => s.toggle);
  const next = useLabStore((s) => s.next);
  const back = useLabStore((s) => s.back);
  const end = useLabStore((s) => s.end);
  const now = useRunClock(true);

  useEffect(() => {
    void requestWakeLock();
    return () => {
      void releaseWakeLock();
    };
  }, []);

  if (!run) return null;
  const view = runView(run, now);
  const stage = run.caseSnapshot.stages[run.stageIndex];
  const weight = caseWeight(run.caseSnapshot);
  const rhythm = stage.rhythm ? t(`lab.rhythm.${stage.rhythm}` as MessageKey) : t('lab.rhythm.none');
  const clinicalActions = view.actions.filter((a) => a.kind === 'clinical');
  const teamActions = view.actions.filter((a) => a.kind === 'team');

  const renderAction = (a: RunViewAction) => (
    <div key={a.id} dir="auto">
      <Button
        variant={a.doneSec != null ? 'good' : 'neutral'}
        pressed={a.doneSec != null}
        label={a.label || t('lab.editor.actionLabel')}
        sub={
          (a.critical ? `${t('lab.editor.critical')} · ` : '') +
          (a.doneSec != null ? t('lab.runner.doneAt', { time: formatClock(a.doneSec * 1000) }) : t('lab.runner.tapToMark'))
        }
        onClick={() => toggle(a.id)}
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <p dir="auto" className="min-w-0 break-words text-lg font-bold text-ink">
          {run.caseSnapshot.title || t('lab.editor.newTitle')}
        </p>
        <span dir="ltr" className="font-mono tnum text-xl text-cyber">
          {formatClock(view.elapsedSec * 1000)}
        </span>
      </div>
      {weight !== null ? <p className="text-sm font-bold text-ink">{t('lab.weight', { kg: weight })}</p> : null}
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-mute">
        {t('lab.runner.stageOf', { n: view.stageNo, total: view.stageCount })}
      </p>

      <Panel accent="cyber">
        <div dir="auto" className="text-2xl font-bold leading-snug text-ink">
          {stage.cue}
        </div>
        <div dir="auto" className="mt-1 text-lg font-semibold text-cyber">
          {rhythm}
          {stage.rhythmText ? ` · ${stage.rhythmText}` : ''}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1 font-mono text-sm">
          <span className="text-mute">{t('lab.runner.vital', { label: t('lab.editor.hr'), value: stage.vitals.hr })}</span>
          <span className="text-mute">{t('lab.runner.vital', { label: t('lab.editor.bp'), value: stage.vitals.bp })}</span>
          <span className="text-mute">{t('lab.runner.vital', { label: t('lab.editor.spo2'), value: stage.vitals.spo2 })}</span>
          <span className="text-mute">{t('lab.runner.vital', { label: t('lab.editor.vitalOther'), value: stage.vitals.other })}</span>
        </div>
      </Panel>

      {clinicalActions.map(renderAction)}

      {teamActions.length > 0 ? (
        <>
          <h3 className="mt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-mute">
            {t('lab.runner.teamHeading')}
          </h3>
          {teamActions.map(renderAction)}
        </>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" label={t('lab.runner.back')} onClick={back} disabled={!view.canBack} />
        <Button variant="cyber" label={t('lab.runner.next')} onClick={next} disabled={!view.canNext} />
      </div>
      <HoldButton variant="crit" label={t('lab.runner.end')} sub={t('lab.runner.endHold')} durationMs={1500} onComplete={end} />
    </div>
  );
}
