import { useRef, useState } from 'react';
import { AlertTriangle, Copy, Download, Pencil, Play, Plus, Upload } from 'lucide-react';
import { Banner } from '../../shared/ui/Banner';
import { Button } from '../../shared/ui/Button';
import { Chip } from '../../shared/ui/Chip';
import { HoldButton } from '../../shared/ui/HoldButton';
import { Panel } from '../../shared/ui/Panel';
import { useT } from '../../shared/ui/useT';
import { downloadText } from '../../shared/platform/download';
import type { MessageKey } from '../../domain/i18n/en';
import { COURSES, type Course, type LabCase } from './domain/case';
import { STARTER_CASES } from './content/starterCases';
import { caseFileName, exportCaseJson } from './domain/caseStore';
import { filterCases, isUnreviewed, type CourseFilter } from './domain/caseView';
import { useLabStore } from './store';

/** Grouped case list with course filter, New / Import, and Run / Edit / Duplicate / Export / Delete per case. */
export function CaseList({
  onNew,
  onEdit,
  onRun,
  onGuide,
  onFromTemplate,
}: {
  onNew: (course: Course) => void;
  onEdit: (id: string) => void;
  onRun: (id: string) => void;
  onGuide: (course: Course) => void;
  onFromTemplate: (template: LabCase) => void;
}) {
  const { t } = useT();
  const cases = useLabStore((s) => s.cases);
  const duplicateCase = useLabStore((s) => s.duplicateCase);
  const deleteCase = useLabStore((s) => s.deleteCase);
  const importFile = useLabStore((s) => s.importFile);
  const importError = useLabStore((s) => s.importError);
  const saveFailed = useLabStore((s) => s.saveFailed);
  const [filter, setFilter] = useState<CourseFilter>('ALL');
  const [picking, setPicking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const importMessage = importError ? t(`lab.importErrors.${importError}` as MessageKey) : null;
  const visibleCases = filterCases(cases, filter);
  const newCourse: Course = filter === 'ALL' ? 'ACLS' : filter;
  const starters = STARTER_CASES.filter((s) => filter === 'ALL' || s.course === filter);

  return (
    <div className="flex flex-col gap-3">
      <Banner tone="warn">{t('lab.editor.noIdentifiers')}</Banner>
      {saveFailed ? (
        <Banner tone="crit" role="alert">
          {t('lab.saveFailed')}
        </Banner>
      ) : null}
      {importMessage ? (
        <Banner tone="crit" role="alert">
          {importMessage}
        </Banner>
      ) : null}

      <div>
        <p className="mb-1 text-xs font-bold text-mute">{t('lab.list.filter')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Chip
            selected={filter === 'ALL'}
            onClick={() => setFilter('ALL')}
            className="px-2 text-center text-sm leading-tight"
          >
            {t('lab.list.all')}
          </Chip>
          {COURSES.map((c) => (
            <Chip
              key={c}
              selected={filter === c}
              onClick={() => setFilter(c)}
              className="px-2 text-center text-sm leading-tight"
            >
              {t(`lab.course.${c}` as MessageKey)}
            </Chip>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {COURSES.map((c) => (
          <Button
            key={c}
            size="compact"
            variant="ghost"
            label={t('lab.guide.button')}
            sub={t(`lab.course.${c}` as MessageKey)}
            onClick={() => onGuide(c)}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" icon={Plus} label={t('lab.newCase')} sub={t('lab.newHint')} onClick={() => onNew(newCourse)} />
        <Button variant="ghost" icon={Upload} label={t('lab.import')} onClick={() => fileRef.current?.click()} />
      </div>
      <Button variant="ghost" label={t('lab.starter.button')} pressed={picking} onClick={() => setPicking((p) => !p)} />
      {picking ? (
        <Panel title={t('lab.starter.heading')}>
          <p className="mb-2 text-xs text-mute">{t('lab.starter.hint')}</p>
          {starters.length === 0 ? <p className="text-sm text-mute">{t('lab.starter.empty')}</p> : null}
          <div className="flex flex-col gap-2">
            {starters.map((s) => (
              <div key={s.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-panel2 p-3">
                <p dir="auto" className="break-words text-base font-bold text-ink">
                  {s.title}
                </p>
                <p className="text-[11px] text-mute">
                  {t(`lab.course.${s.course}` as MessageKey)} · {t('lab.stagesCount', { n: s.stages.length })}
                </p>
                <Button
                  variant="primary"
                  label={t('lab.starter.use')}
                  onClick={() => {
                    setPicking(false);
                    onFromTemplate(s);
                  }}
                />
              </div>
            ))}
          </div>
        </Panel>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void file.text().then((text) => importFile(text));
        }}
      />

      {cases.length === 0 ? (
        <p className="text-sm text-mute">{t('lab.empty')}</p>
      ) : visibleCases.length === 0 ? (
        <p className="text-sm text-mute">{t('lab.list.emptyCourse')}</p>
      ) : null}

      {COURSES.map((group) => {
        const list = visibleCases.filter((x) => x.course === group);
        if (list.length === 0) return null;
        return (
          <section key={group} className="flex flex-col gap-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-mute">{t(`lab.course.${group}` as MessageKey)}</h3>
            {list.map((item) => (
              <Panel key={item.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p dir="auto" className="min-w-0 break-words text-base font-bold text-ink">
                    {item.title || t('lab.editor.newTitle')}
                  </p>
                  {isUnreviewed(item) ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-warn/60 bg-warn/15 px-2.5 py-0.5 text-xs font-bold text-warn">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {t('lab.list.notReviewed')}
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-mute">{t('lab.stagesCount', { n: item.stages.length })}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button size="compact" variant="good" icon={Play} label={t('lab.run')} onClick={() => onRun(item.id)} />
                  <Button size="compact" variant="ghost" icon={Pencil} label={t('lab.edit')} onClick={() => onEdit(item.id)} />
                  <Button
                    size="compact"
                    variant="ghost"
                    icon={Copy}
                    label={t('lab.duplicate')}
                    onClick={() => duplicateCase(item.id)}
                  />
                  <Button
                    size="compact"
                    variant="ghost"
                    icon={Download}
                    label={t('lab.export')}
                    onClick={() => downloadText(caseFileName(item), exportCaseJson(item), 'application/json')}
                  />
                  <HoldButton variant="ghost" label={t('lab.delete')} sub={t('lab.deleteHold')} onComplete={() => deleteCase(item.id)} />
                </div>
              </Panel>
            ))}
          </section>
        );
      })}
    </div>
  );
}
