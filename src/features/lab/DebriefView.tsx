import { useState } from 'react';
import { Banner } from '../../shared/ui/Banner';
import { Button } from '../../shared/ui/Button';
import { Panel } from '../../shared/ui/Panel';
import { useT, type TFn } from '../../shared/ui/useT';
import { clockNow } from '../../shared/platform/clock';
import { downloadText } from '../../shared/platform/download';
import type { MessageKey } from '../../domain/i18n/en';
import { formatClock } from '../../domain/timing';
import { caseFileName } from './domain/caseStore';
import { buildDebrief, debriefText, type DebriefAction } from './domain/debrief';
import { ResourceLinks } from './ResourceLinks';
import { useLabStore } from './store';

function actionLine(t: TFn, a: DebriefAction): string {
  if (a.status === 'missed') return t('lab.debrief.actionMissed', { label: a.label });
  const time = formatClock((a.atSec ?? 0) * 1000);
  if (a.status === 'late') {
    return t('lab.debrief.actionLate', { time, target: formatClock((a.targetSec ?? 0) * 1000), label: a.label });
  }
  return t('lab.debrief.actionDone', { time, label: a.label });
}

/** Post-run debrief: missed critical first, then every stage, questions and resources. */
export function DebriefView() {
  const { t, lang } = useT();
  const run = useLabStore((s) => s.run);
  const closeRun = useLabStore((s) => s.closeRun);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  if (!run) return null;
  const d = buildDebrief(run, clockNow());
  const filename = `${caseFileName(run.caseSnapshot).replace(/\.json$/, '')}-debrief.txt`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(debriefText(d, lang));
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xl font-bold text-ink">{t('lab.debrief.heading')}</h3>

      {d.unreviewed ? (
        <Banner tone="warn" role="status">
          {t('lab.debrief.unreviewed')}
        </Banner>
      ) : null}

      <Panel>
        <p dir="auto" className="break-words text-lg font-bold text-ink">
          {d.title || t('lab.editor.newTitle')}
        </p>
        <p className="text-sm text-mute">
          {t('lab.debrief.summary', { course: t(`lab.course.${d.course}` as MessageKey), time: formatClock(d.totalSec * 1000) })}
        </p>
        <p className="mt-1 text-sm text-mute">{t('lab.debrief.counts', { ...d.counts })}</p>
        {d.hasTeam ? (
          <p className="mt-1 text-sm text-ink">
            {t('lab.debrief.split', {
              cDone: d.kinds.clinical.done,
              cLate: d.kinds.clinical.late,
              cMissed: d.kinds.clinical.missed,
              tDone: d.kinds.team.done,
              tLate: d.kinds.team.late,
              tMissed: d.kinds.team.missed,
            })}
          </p>
        ) : null}
      </Panel>

      {d.criticalMissed.length > 0 ? (
        <Panel title={t('lab.debrief.missedCritical')} accent="crit">
          {d.criticalMissed.map((m) => (
            <p key={`${m.stage}-${m.label}`} dir="auto" className="text-sm font-semibold text-crit">
              {t('lab.debrief.criticalLine', { stage: m.stage, label: m.label })}
            </p>
          ))}
        </Panel>
      ) : null}

      {d.stages.map((stage) => (
        <Panel key={stage.index}>
          <p dir="auto" className="text-base font-bold text-ink">
            {t('lab.debrief.stage', { n: stage.index, cue: stage.cue })}
          </p>
          {stage.actions.map((a) => (
            <p key={`${stage.index}-${a.label}`} dir="auto" className="mt-1 text-sm text-ink">
              {actionLine(t, a)}
            </p>
          ))}
          {stage.points.length > 0 ? (
            <>
              <p className="mt-2 text-xs font-bold text-mute">{t('lab.debrief.points')}</p>
              {stage.points.map((point, i) => (
                <p key={i} dir="auto" className="text-sm text-mute">
                  {t('lab.debrief.point', { point })}
                </p>
              ))}
            </>
          ) : null}
        </Panel>
      ))}

      {d.questions.length > 0 ? (
        <Panel title={t('lab.debrief.questions')}>
          <ul className="list-disc space-y-1.5 ps-5 text-sm text-ink">
            {d.questions.map((question, i) => (
              <li key={i} className="break-words">
                <span dir="auto">{question}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {d.resources.length > 0 ? (
        <Panel title={t('lab.debrief.resources')}>
          <ResourceLinks resources={d.resources} />
        </Panel>
      ) : null}

      {copyState !== 'idle' ? (
        <Banner tone={copyState === 'copied' ? 'good' : 'crit'} role="status">
          {t(copyState === 'copied' ? 'lab.debrief.copied' : 'lab.debrief.copyFailed')}
        </Banner>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="cyber" label={t('lab.debrief.copy')} onClick={() => void copy()} />
        <Button
          variant="ghost"
          label={t('lab.debrief.download')}
          onClick={() => downloadText(filename, debriefText(d, lang), 'text/plain')}
        />
      </div>
      <Button variant="neutral" label={t('lab.debrief.close')} onClick={closeRun} />
    </div>
  );
}
