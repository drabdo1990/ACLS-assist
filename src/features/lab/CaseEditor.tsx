import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Banner } from '../../shared/ui/Banner';
import { Button } from '../../shared/ui/Button';
import { Chip } from '../../shared/ui/Chip';
import { Panel } from '../../shared/ui/Panel';
import { TextField } from '../../shared/ui/TextField';
import { useT } from '../../shared/ui/useT';
import type { MessageKey } from '../../domain/i18n/en';
import {
  COURSES,
  LAB_RHYTHMS,
  LIMITS,
  emptyStage,
  randomId,
  sanitizeCase,
  type LabAction,
  type LabCase,
  type LabStage,
} from './domain/case';
import { useLabStore } from './store';

const numOrNull = (v: string): number | null => {
  const s = v.trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** Case editor: everything here is instructor text, so inputs and displays use dir="auto". */
export function CaseEditor({ draft, onCancel, onSaved }: { draft: LabCase; onCancel: () => void; onSaved: () => void }) {
  const { t } = useT();
  const updateCase = useLabStore((s) => s.updateCase);
  const [c, setC] = useState<LabCase>(() => JSON.parse(JSON.stringify(draft)) as LabCase);
  const [error, setError] = useState<'invalid' | 'storage' | null>(null);

  const patch = (p: Partial<LabCase>) => setC((x) => ({ ...x, ...p }));
  const patchStage = (i: number, p: Partial<LabStage>) =>
    setC((x) => ({ ...x, stages: x.stages.map((s, j) => (j === i ? { ...s, ...p } : s)) }));
  const patchAction = (i: number, k: number, p: Partial<LabAction>) =>
    setC((x) => ({
      ...x,
      stages: x.stages.map((s, j) =>
        j === i ? { ...s, actions: s.actions.map((a, m) => (m === k ? { ...a, ...p } : a)) } : s,
      ),
    }));

  const addStage = () =>
    setC((x) => (x.stages.length >= LIMITS.stages ? x : { ...x, stages: [...x.stages, emptyStage(randomId)] }));
  const removeStage = (i: number) =>
    setC((x) => (x.stages.length <= 1 ? x : { ...x, stages: x.stages.filter((_, j) => j !== i) }));
  const moveStage = (i: number, by: -1 | 1) =>
    setC((x) => {
      const j = i + by;
      if (j < 0 || j >= x.stages.length) return x;
      const stages = [...x.stages];
      [stages[i], stages[j]] = [stages[j], stages[i]];
      return { ...x, stages };
    });
  const addAction = (i: number) =>
    setC((x) => ({
      ...x,
      stages: x.stages.map((s, j) =>
        j === i && s.actions.length < LIMITS.actions
          ? { ...s, actions: [...s.actions, { id: randomId(), label: '', critical: false, targetSec: null, kind: 'clinical' }] }
          : s,
      ),
    }));
  const removeAction = (i: number, k: number) =>
    setC((x) => ({
      ...x,
      stages: x.stages.map((s, j) => (j === i ? { ...s, actions: s.actions.filter((_, m) => m !== k) } : s)),
    }));
  const addPoint = (i: number) =>
    setC((x) => ({
      ...x,
      stages: x.stages.map((s, j) =>
        j === i && s.debrief.length < LIMITS.debrief ? { ...s, debrief: [...s.debrief, ''] } : s,
      ),
    }));
  const patchPoint = (i: number, k: number, value: string) =>
    setC((x) => ({
      ...x,
      stages: x.stages.map((s, j) =>
        j === i ? { ...s, debrief: s.debrief.map((p, m) => (m === k ? value : p)) } : s,
      ),
    }));
  const removePoint = (i: number, k: number) =>
    setC((x) => ({
      ...x,
      stages: x.stages.map((s, j) => (j === i ? { ...s, debrief: s.debrief.filter((_, m) => m !== k) } : s)),
    }));

  const save = () => {
    if (!sanitizeCase(c)) {
      setError('invalid');
      return;
    }
    if (!updateCase(c)) {
      setError('storage');
      return;
    }
    onSaved();
  };

  return (
    <div className="flex flex-col gap-3">
      <Banner tone="warn">{t('lab.editor.noIdentifiers')}</Banner>
      {error ? (
        <Banner tone="crit" role="alert">
          {t(error === 'invalid' ? 'lab.editor.invalid' : 'lab.saveFailed')}
        </Banner>
      ) : null}

      <TextField
        label={t('lab.editor.titleLabel')}
        value={c.title}
        onChange={(v) => patch({ title: v })}
        maxLength={LIMITS.title}
        dir="auto"
      />
      <TextField label={t('lab.editor.stem')} value={c.stem} onChange={(v) => patch({ stem: v })} maxLength={LIMITS.stem} dir="auto" />

      <div>
        <p className="mb-1 text-xs font-bold text-mute">{t('lab.editor.course')}</p>
        <div className="grid grid-cols-3 gap-2">
          {COURSES.map((course) => (
            <Chip
              key={course}
              selected={c.course === course}
              onClick={() => patch({ course, ...(course === 'PALS' ? {} : { weightKg: null }) })}
            >
              {t(`lab.course.${course}` as MessageKey)}
            </Chip>
          ))}
        </div>
      </div>

      {c.course === 'PALS' ? (
        <>
          <TextField
            label={t('lab.editor.weight')}
            value={c.weightKg == null ? '' : String(c.weightKg)}
            onChange={(v) => patch({ weightKg: numOrNull(v) })}
            dir="ltr"
            mono
          />
          <p className="-mt-2 text-[11px] text-mute">{t('lab.editor.weightHint')}</p>
        </>
      ) : null}

      <p className="text-xs font-bold uppercase tracking-[0.18em] text-mute">{t('lab.editor.stages')}</p>

      {c.stages.map((stage, i) => (
        <Panel key={stage.id} title={t('lab.editor.stageN', { n: i + 1 })}>
          <div className="flex flex-col gap-2">
            <TextField label={t('lab.editor.cue')} value={stage.cue} onChange={(v) => patchStage(i, { cue: v })} maxLength={LIMITS.cue} dir="auto" />

            <div>
              <p className="mb-1 text-xs font-bold text-mute">{t('lab.editor.rhythm')}</p>
              <div className="grid grid-cols-3 gap-2">
                <Chip selected={stage.rhythm === null} onClick={() => patchStage(i, { rhythm: null })}>
                  {t('lab.rhythm.none')}
                </Chip>
                {LAB_RHYTHMS.map((r) => (
                  <Chip key={r} selected={stage.rhythm === r} onClick={() => patchStage(i, { rhythm: r })}>
                    {t(`lab.rhythm.${r}` as MessageKey)}
                  </Chip>
                ))}
              </div>
            </div>

            <TextField
              label={t('lab.editor.rhythmText')}
              value={stage.rhythmText}
              onChange={(v) => patchStage(i, { rhythmText: v })}
              maxLength={LIMITS.rhythmText}
              dir="auto"
            />

            <div className="grid grid-cols-2 gap-2">
              <TextField label={t('lab.editor.hr')} value={stage.vitals.hr} onChange={(v) => patchStage(i, { vitals: { ...stage.vitals, hr: v } })} maxLength={LIMITS.vital} dir="auto" />
              <TextField label={t('lab.editor.bp')} value={stage.vitals.bp} onChange={(v) => patchStage(i, { vitals: { ...stage.vitals, bp: v } })} maxLength={LIMITS.vital} dir="auto" />
              <TextField label={t('lab.editor.spo2')} value={stage.vitals.spo2} onChange={(v) => patchStage(i, { vitals: { ...stage.vitals, spo2: v } })} maxLength={LIMITS.vital} dir="auto" />
              <TextField label={t('lab.editor.vitalOther')} value={stage.vitals.other} onChange={(v) => patchStage(i, { vitals: { ...stage.vitals, other: v } })} maxLength={LIMITS.vital} dir="auto" />
            </div>

            <p className="text-xs font-bold text-mute">{t('lab.editor.actions')}</p>
            {stage.actions.map((action, k) => (
              <div key={action.id} className="flex flex-col gap-2 rounded-xl border border-line bg-panel2 p-2">
                <TextField label={t('lab.editor.actionLabel')} value={action.label} onChange={(v) => patchAction(i, k, { label: v })} maxLength={LIMITS.label} dir="auto" />
                <div className="grid grid-cols-2 gap-2">
                  <TextField
                    label={t('lab.editor.target')}
                    value={action.targetSec == null ? '' : String(action.targetSec)}
                    onChange={(v) => {
                      const n = numOrNull(v);
                      patchAction(i, k, {
                        targetSec: n != null && Number.isInteger(n) && n >= 1 && n <= 3600 ? n : null,
                      });
                    }}
                    dir="ltr"
                    mono
                  />
                  <Chip selected={action.critical} onClick={() => patchAction(i, k, { critical: !action.critical })}>
                    {t('lab.editor.critical')}
                  </Chip>
                </div>
                <Button size="compact" variant="ghost" label={t('lab.editor.remove')} onClick={() => removeAction(i, k)} />
              </div>
            ))}
            <Button size="compact" variant="ghost" icon={Plus} label={t('lab.editor.addAction')} onClick={() => addAction(i)} disabled={stage.actions.length >= LIMITS.actions} />

            <p className="text-xs font-bold text-mute">{t('lab.editor.debrief')}</p>
            {stage.debrief.map((point, k) => (
              <div key={k} className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <TextField label={t('lab.editor.pointN', { n: k + 1 })} value={point} onChange={(v) => patchPoint(i, k, v)} maxLength={LIMITS.point} dir="auto" />
                </div>
                <Button size="compact" variant="ghost" label={t('lab.editor.remove')} onClick={() => removePoint(i, k)} />
              </div>
            ))}
            <Button size="compact" variant="ghost" icon={Plus} label={t('lab.editor.addPoint')} onClick={() => addPoint(i)} disabled={stage.debrief.length >= LIMITS.debrief} />

            <div className="grid grid-cols-3 gap-2">
              <Button size="compact" variant="ghost" label={t('lab.editor.up')} onClick={() => moveStage(i, -1)} disabled={i === 0} />
              <Button size="compact" variant="ghost" label={t('lab.editor.down')} onClick={() => moveStage(i, 1)} disabled={i === c.stages.length - 1} />
              <Button size="compact" variant="ghost" label={t('lab.editor.remove')} onClick={() => removeStage(i)} disabled={c.stages.length <= 1} />
            </div>
          </div>
        </Panel>
      ))}

      <Button variant="ghost" icon={Plus} label={t('lab.editor.addStage')} onClick={addStage} disabled={c.stages.length >= LIMITS.stages} />

      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" label={t('lab.editor.save')} onClick={save} />
        <Button variant="ghost" label={t('lab.editor.cancel')} onClick={onCancel} />
      </div>
    </div>
  );
}
