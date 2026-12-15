import { useState } from 'react';
import { Sheet } from '../../shared/ui/Sheet';
import { useT } from '../../shared/ui/useT';
import { CaseEditor } from './CaseEditor';
import { CaseList } from './CaseList';
import { DebriefView } from './DebriefView';
import { Runner } from './Runner';
import type { Course, LabCase } from './domain/case';
import { useLabStore } from './store';

/** Skills lab sheet: case list, editor, live runner and debrief. Idle-screen only. */
export function LabSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT();
  const [editing, setEditing] = useState<LabCase | null>(null);
  const createCase = useLabStore((s) => s.createCase);
  const run = useLabStore((s) => s.run);

  const close = () => {
    setEditing(null);
    onClose();
  };

  const create = (course: Course) => {
    const id = createCase(course);
    const created = useLabStore.getState().cases.find((c) => c.id === id);
    if (created) setEditing(created);
  };

  const edit = (id: string) => {
    const c = useLabStore.getState().cases.find((x) => x.id === id);
    // Edit a copy: typing must not write to storage until Save.
    if (c) setEditing(JSON.parse(JSON.stringify(c)) as LabCase);
  };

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
        ) : (
          <>
            <p className="mb-3 text-xs leading-snug text-mute">{t('lab.intro')}</p>
            <CaseList onNew={create} onEdit={edit} />
          </>
        )}
      </div>
    </Sheet>
  );
}
