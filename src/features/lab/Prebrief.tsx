import { useState } from 'react';
import { Check, Circle, Play } from 'lucide-react';
import { Banner } from '../../shared/ui/Banner';
import { Button } from '../../shared/ui/Button';
import { Panel } from '../../shared/ui/Panel';
import { useT } from '../../shared/ui/useT';
import type { MessageKey } from '../../domain/i18n/en';
import type { LabCase } from './domain/case';
import { caseWeight, isUnreviewed } from './domain/caseView';

/**
 * Prebrief screen shown before the run clock starts. Checklist state stays local and is never
 * persisted, so a reload during prebrief starts no run and shows the checklist unticked again.
 */
export function Prebrief({
  labCase,
  onBegin,
  onBack,
}: {
  labCase: LabCase;
  onBegin: () => void;
  onBack: () => void;
}) {
  const { t } = useT();
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const unreviewed = isUnreviewed(labCase);

  const toggleItem = (index: number) => {
    setChecked((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xl font-bold text-ink">{t('lab.prebrief.heading')}</h3>

      {unreviewed ? (
        <Banner tone="warn" role="alert">
          {t('lab.prebrief.unreviewedWarn')}
        </Banner>
      ) : null}

      <Panel>
        <p dir="auto" className="break-words text-lg font-bold text-ink">
          {labCase.title || t('lab.editor.newTitle')}
        </p>
        <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.12em] text-mute">
          {t(`lab.course.${labCase.course}` as MessageKey)}
        </p>
        {caseWeight(labCase) !== null ? (
          <p className="mt-1 text-sm font-bold text-ink">{t('lab.weight', { kg: caseWeight(labCase)! })}</p>
        ) : null}
        {labCase.stem.trim() ? (
          <p dir="auto" className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
            {labCase.stem}
          </p>
        ) : null}
      </Panel>

      {labCase.objectives.length > 0 ? (
        <Panel title={t('lab.prebrief.objectives')}>
          <ul className="list-disc space-y-1.5 ps-5 text-sm text-ink">
            {labCase.objectives.map((obj, i) => (
              <li key={i} className="break-words">
                <span dir="auto">{obj}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {labCase.prebrief.length > 0 ? (
        <Panel title={t('lab.prebrief.checklist')}>
          <p className="mb-2 text-xs text-mute">{t('lab.prebrief.checklistHint')}</p>
          <div className="flex flex-col gap-2">
            {labCase.prebrief.map((item, i) => {
              const isChecked = !!checked[i];
              return (
                <div key={i} dir="auto">
                  <Button
                    variant={isChecked ? 'good' : 'neutral'}
                    pressed={isChecked}
                    icon={isChecked ? Check : Circle}
                    label={item}
                    sub={t(isChecked ? 'lab.prebrief.checked' : 'lab.prebrief.tapToCheck')}
                    onClick={() => toggleItem(i)}
                  />
                </div>
              );
            })}
          </div>
        </Panel>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button variant="good" icon={Play} label={t('lab.prebrief.begin')} onClick={onBegin} />
        <Button variant="ghost" label={t('lab.prebrief.back')} onClick={onBack} />
      </div>
    </div>
  );
}
