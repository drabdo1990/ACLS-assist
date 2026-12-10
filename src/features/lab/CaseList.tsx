import { useRef, useState } from 'react';
import { Copy, Download, Pencil, Play, Plus, Upload } from 'lucide-react';
import { Banner } from '../../shared/ui/Banner';
import { Button } from '../../shared/ui/Button';
import { Chip } from '../../shared/ui/Chip';
import { HoldButton } from '../../shared/ui/HoldButton';
import { Panel } from '../../shared/ui/Panel';
import { useT } from '../../shared/ui/useT';
import { downloadText } from '../../shared/platform/download';
import type { MessageKey } from '../../domain/i18n/en';
import { COURSES, type Course } from './domain/case';
import { caseFileName, exportCaseJson } from './domain/caseStore';
import { useLabStore } from './store';

/** Grouped case list with New / Import on top and Run / Edit / Duplicate / Export / Delete per case. */
export function CaseList({ onNew, onEdit }: { onNew: (course: Course) => void; onEdit: (id: string) => void }) {
  const { t } = useT();
  const cases = useLabStore((s) => s.cases);
  const duplicateCase = useLabStore((s) => s.duplicateCase);
  const deleteCase = useLabStore((s) => s.deleteCase);
  const importFile = useLabStore((s) => s.importFile);
  const importError = useLabStore((s) => s.importError);
  const saveFailed = useLabStore((s) => s.saveFailed);
  const start = useLabStore((s) => s.start);
  const [course, setCourse] = useState<Course>('ACLS');
  const fileRef = useRef<HTMLInputElement>(null);

  const importMessage = importError ? t(`lab.importErrors.${importError}` as MessageKey) : null;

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

      <div className="grid grid-cols-3 gap-2">
        {COURSES.map((c) => (
          <Chip key={c} selected={course === c} onClick={() => setCourse(c)}>
            {t(`lab.course.${c}` as MessageKey)}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" icon={Plus} label={t('lab.newCase')} sub={t('lab.newHint')} onClick={() => onNew(course)} />
        <Button variant="ghost" icon={Upload} label={t('lab.import')} onClick={() => fileRef.current?.click()} />
      </div>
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

      {cases.length === 0 ? <p className="text-sm text-mute">{t('lab.empty')}</p> : null}

      {COURSES.map((group) => {
        const list = cases.filter((x) => x.course === group);
        if (list.length === 0) return null;
        return (
          <section key={group} className="flex flex-col gap-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-mute">{t(`lab.course.${group}` as MessageKey)}</h3>
            {list.map((item) => (
              <Panel key={item.id}>
                <p dir="auto" className="break-words text-base font-bold text-ink">
                  {item.title || t('lab.editor.newTitle')}
                </p>
                <p className="text-[11px] text-mute">{t('lab.stagesCount', { n: item.stages.length })}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button size="compact" variant="good" icon={Play} label={t('lab.run')} onClick={() => start(item.id)} />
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
