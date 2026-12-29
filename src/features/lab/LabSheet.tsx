import { useState } from 'react';
import { Sheet } from '../../shared/ui/Sheet';
import { useT } from '../../shared/ui/useT';
import { CaseEditor } from './CaseEditor';
import { CaseList } from './CaseList';
import { DebriefView } from './DebriefView';
import { Prebrief } from './Prebrief';
import { Runner } from './Runner';
import { TrackGuide } from './TrackGuide';
import type { Course, LabCase } from './domain/case';
import { isUnreviewed } from './domain/caseView';
import { useLabStore } from './store';

/** Skills lab sheet: case list, editor, prebrief, live runner and debrief. Idle-screen only. */
export function LabSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT();
  const [editing, setEditing] = useState<LabCase | null>(null);
  const [preparing, setPreparing] = useState<string | null>(null);
  const [guide, setGuide] = useState<Course | null>(null);
  const createCase = useLabStore((s) => s.createCase);
  const createFromTemplate = useLabStore((s) => s.createFromTemplate);
  const start = useLabStore((s) => s.start);
  const cases = useLabStore((s) => s.cases);
  const run = useLabStore((s) => s.run);

  const close = () => {
    setEditing(null);
    setPreparing(null);
    setGuide(null);
    onClose();
  };

  const create = (course: Course) => {
    const id = createCase(course);
    const created = useLabStore.getState().cases.find((c) => c.id === id);
    if (created) setEditing(created);
  };

  const fromTemplate = (template: LabCase) => {
    const id = createFromTemplate(template);
    const created = useLabStore.getState().cases.find((c) => c.id === id);
    if (created) setEditing(JSON.parse(JSON.stringify(created)) as LabCase);
  };

  const edit = (id: string) => {
    const c = useLabStore.getState().cases.find((x) => x.id === id);
    // Edit a copy: typing must not write to storage until Save.
    if (c) setEditing(JSON.parse(JSON.stringify(c)) as LabCase);
  };

  const handleRun = (id: string) => {
    const c = useLabStore.getState().cases.find((x) => x.id === id);
    if (!c) return;
    if (c.prebrief.length > 0 || isUnreviewed(c)) {
      setPreparing(id);
    } else {
      start(id);
    }
  };

  const preparingCase = preparing ? (cases.find((x) => x.id === preparing) ?? null) : null;

  return (
    <Sheet open={open} title={t('lab.title')} onClose={close} closeLabel={t('lab.close')}>
      <div className="mx-auto w-full max-w-3xl px-3 pt-3 pb-appbar">
        {editing ? (
          <CaseEditor key={editing.id} draft={editing} onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />
        ) : run ? (
          run.endedAt != null ? (
            <DebriefView />
          ) : (
            <Runner />
          )
        ) : preparingCase ? (
          <Prebrief
            key={preparingCase.id}
            labCase={preparingCase}
            onBack={() => setPreparing(null)}
            onBegin={() => {
              const id = preparingCase.id;
              setPreparing(null);
              start(id);
            }}
          />
        ) : guide ? (
          <TrackGuide course={guide} onBack={() => setGuide(null)} />
        ) : (
          <>
            <p className="mb-3 text-xs leading-snug text-mute">{t('lab.intro')}</p>
            <CaseList onNew={create} onEdit={edit} onRun={handleRun} onGuide={setGuide} onFromTemplate={fromTemplate} />
          </>
        )}
      </div>
    </Sheet>
  );
}
