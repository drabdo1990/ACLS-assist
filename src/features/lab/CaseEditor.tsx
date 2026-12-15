import { useState } from 'react';
import { AlertTriangle, Check, Plus } from 'lucide-react';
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
  type LabResource,
  type LabStage,
} from './domain/case';
import { dropBlankItems, isResourceUrlInvalid, isUnreviewed } from './domain/caseView';
import { useLabStore } from './store';

const numOrNull = (v: string): number | null => {
  const s = v.trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

function StringListSection({
  title,
  items,
  maxCount,
  itemLabel,
  addLabel,
  removeLabel,
  onAdd,
  onChange,
  onRemove,
}: {
  title: string;
  items: string[];
  maxCount: number;
  itemLabel: (index: number) => string;
  addLabel: string;
  removeLabel: string;
  onAdd: () => void;
  onChange: (index: number, value: string) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <Panel title={title}>
      <div className="flex flex-col gap-2">
        {items.map((item, k) => (
          <div key={k} className="flex flex-col gap-2">
            <TextField label={itemLabel(k)} value={item} onChange={(v) => onChange(k, v)} maxLength={LIMITS.listItem} dir="auto" />
            <Button size="compact" variant="ghost" label={removeLabel} onClick={() => onRemove(k)} />
          </div>
        ))}
        <Button size="compact" variant="ghost" icon={Plus} label={addLabel} onClick={onAdd} disabled={items.length >= maxCount} />
      </div>
    </Panel>
  );
}

/** Case editor: everything here is instructor text, so inputs and displays use dir="auto". */
export function CaseEditor({ draft, onCancel, onSaved }: { draft: LabCase; onCancel: () => void; onSaved: () => void }) {
  const { t } = useT();
  const updateCase = useLabStore((s) => s.updateCase);
  const setReviewed = useLabStore((s) => s.setReviewed);
  const [c, setC] = useState<LabCase>(() => JSON.parse(JSON.stringify(draft)) as LabCase);
  const [error, setError] = useState<'invalid' | 'storage' | null>(null);
  const [saveAttempted, setSaveAttempted] = useState(false);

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

  const addListItem = (key: 'objectives' | 'prebrief' | 'debriefQuestions', max: number) =>
    setC((x) => (x[key].length >= max ? x : { ...x, [key]: [...x[key], ''] }));
  const patchListItem = (key: 'objectives' | 'prebrief' | 'debriefQuestions', k: number, value: string) =>
    setC((x) => ({ ...x, [key]: x[key].map((item, m) => (m === k ? value : item)) }));
  const removeListItem = (key: 'objectives' | 'prebrief' | 'debriefQuestions', k: number) =>
    setC((x) => ({ ...x, [key]: x[key].filter((_, m) => m !== k) }));

  const addResource = () =>
    setC((x) =>
      x.resources.length >= LIMITS.resources
        ? x
        : {
            ...x,
            resources: [...x.resources, { id: randomId(), title: '', source: '', url: '', note: '' }],
          },
    );
  const patchResource = (k: number, p: Partial<LabResource>) =>
    setC((x) => ({ ...x, resources: x.resources.map((r, m) => (m === k ? { ...r, ...p } : r)) }));
  const removeResource = (k: number) =>
    setC((x) => ({ ...x, resources: x.resources.filter((_, m) => m !== k) }));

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

  const urlError = (url: string): string | null => {
    if (!url.trim() && !saveAttempted) return null;
    return isResourceUrlInvalid(url) ? t('lab.editor.resourceUrlInvalid') : null;
  };

  const toggleReviewed = () => {
    const nextOn = isUnreviewed(c);
    if (!setReviewed(c.id, nextOn)) {
      setError('storage');
      return;
    }
    const updated = useLabStore.getState().cases.find((x) => x.id === c.id);
    // Keep the local draft in sync so a subsequent Save preserves the review state.
    patch({ reviewedAt: updated ? updated.reviewedAt : null });
    setError(null);
  };

  const save = () => {
    setSaveAttempted(true);
    const cleaned: LabCase = {
      ...c,
      objectives: dropBlankItems(c.objectives),
      prebrief: dropBlankItems(c.prebrief),
      debriefQuestions: dropBlankItems(c.debriefQuestions),
    };
    if (c.resources.some((r) => isResourceUrlInvalid(r.url)) || !sanitizeCase(cleaned)) {
      setError('invalid');
      return;
    }
    if (!updateCase(cleaned)) {
      setError('storage');
      return;
    }
    onSaved();
  };

  const unreviewed = isUnreviewed(c);

  return (
    <div className="flex flex-col gap-3">
      <Banner tone="warn">{t('lab.editor.noIdentifiers')}</Banner>
      {error ? (
        <Banner tone="crit" role="alert">
          {t(error === 'invalid' ? 'lab.editor.invalid' : 'lab.saveFailed')}
        </Banner>
      ) : null}

      {c.templateId !== null ? (
        <Panel accent={unreviewed ? 'warn' : 'good'}>
          <Button
            variant={unreviewed ? 'neutral' : 'good'}
            pressed={!unreviewed}
            icon={unreviewed ? AlertTriangle : Check}
            label={t('lab.editor.reviewed')}
            sub={t(unreviewed ? 'lab.editor.reviewedOff' : 'lab.editor.reviewedOn')}
            onClick={toggleReviewed}
          />
        </Panel>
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
              className="px-2 text-center text-sm leading-tight"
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

      <StringListSection
        title={t('lab.editor.objectives')}
        items={c.objectives}
        maxCount={LIMITS.objectives}
        itemLabel={(k) => t('lab.editor.objectiveN', { n: k + 1 })}
        addLabel={t('lab.editor.addObjective')}
        removeLabel={t('lab.editor.remove')}
        onAdd={() => addListItem('objectives', LIMITS.objectives)}
        onChange={(k, v) => patchListItem('objectives', k, v)}
        onRemove={(k) => removeListItem('objectives', k)}
      />

      <StringListSection
        title={t('lab.editor.prebrief')}
        items={c.prebrief}
        maxCount={LIMITS.prebrief}
        itemLabel={(k) => t('lab.editor.prebriefN', { n: k + 1 })}
        addLabel={t('lab.editor.addPrebrief')}
        removeLabel={t('lab.editor.remove')}
        onAdd={() => addListItem('prebrief', LIMITS.prebrief)}
        onChange={(k, v) => patchListItem('prebrief', k, v)}
        onRemove={(k) => removeListItem('prebrief', k)}
      />

      <p className="text-xs font-bold uppercase tracking-[0.18em] text-mute">{t('lab.editor.stages')}</p>

      {c.stages.map((stage, i) => (
        <Panel key={stage.id} title={t('lab.editor.stageN', { n: i + 1 })}>
          <div className="flex flex-col gap-2">
            <TextField label={t('lab.editor.cue')} value={stage.cue} onChange={(v) => patchStage(i, { cue: v })} maxLength={LIMITS.cue} dir="auto" />

            <div>
              <p className="mb-1 text-xs font-bold text-mute">{t('lab.editor.rhythm')}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Chip
                  selected={stage.rhythm === null}
                  onClick={() => patchStage(i, { rhythm: null })}
                  className="px-2 text-center text-sm leading-tight"
                >
                  {t('lab.rhythm.none')}
                </Chip>
                {LAB_RHYTHMS.map((r) => (
                  <Chip
                    key={r}
                    selected={stage.rhythm === r}
                    onClick={() => patchStage(i, { rhythm: r })}
                    className="px-2 text-center text-sm leading-tight"
                  >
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
                <div>
                  <p className="mb-1 text-xs font-bold text-mute">{t('lab.editor.actionKind')}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Chip selected={action.kind === 'clinical'} onClick={() => patchAction(i, k, { kind: 'clinical' })}>
                      {t('lab.editor.kindClinical')}
                    </Chip>
                    <Chip selected={action.kind === 'team'} onClick={() => patchAction(i, k, { kind: 'team' })}>
                      {t('lab.editor.kindTeam')}
                    </Chip>
                  </div>
                </div>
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
              <div key={k} className="flex flex-col gap-2">
                <TextField label={t('lab.editor.pointN', { n: k + 1 })} value={point} onChange={(v) => patchPoint(i, k, v)} maxLength={LIMITS.point} dir="auto" />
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

      <StringListSection
        title={t('lab.editor.debriefQuestions')}
        items={c.debriefQuestions}
        maxCount={LIMITS.debriefQuestions}
        itemLabel={(k) => t('lab.editor.questionN', { n: k + 1 })}
        addLabel={t('lab.editor.addQuestion')}
        removeLabel={t('lab.editor.remove')}
        onAdd={() => addListItem('debriefQuestions', LIMITS.debriefQuestions)}
        onChange={(k, v) => patchListItem('debriefQuestions', k, v)}
        onRemove={(k) => removeListItem('debriefQuestions', k)}
      />

      <Panel title={t('lab.editor.resources')}>
        <div className="flex flex-col gap-2">
          {c.resources.map((res, k) => (
            <div key={res.id} className="flex flex-col gap-2 rounded-xl border border-line bg-panel2 p-2.5">
              <TextField
                label={t('lab.editor.resourceTitle')}
                value={res.title}
                onChange={(v) => patchResource(k, { title: v })}
                maxLength={LIMITS.resourceTitle}
                dir="auto"
              />
              <TextField
                label={t('lab.editor.resourceSource')}
                value={res.source}
                onChange={(v) => patchResource(k, { source: v })}
                maxLength={LIMITS.resourceSource}
                dir="auto"
              />
              <TextField
                label={t('lab.editor.resourceUrl')}
                value={res.url}
                onChange={(v) => patchResource(k, { url: v })}
                placeholder={t('lab.editor.resourceUrlPlaceholder')}
                maxLength={LIMITS.resourceUrl}
                dir="ltr"
                mono
                error={urlError(res.url)}
              />
              <TextField
                label={t('lab.editor.resourceNote')}
                value={res.note}
                onChange={(v) => patchResource(k, { note: v })}
                maxLength={LIMITS.resourceNote}
                dir="auto"
              />
              <Button size="compact" variant="ghost" label={t('lab.editor.remove')} onClick={() => removeResource(k)} />
            </div>
          ))}
          <Button
            size="compact"
            variant="ghost"
            icon={Plus}
            label={t('lab.editor.addResource')}
            onClick={addResource}
            disabled={c.resources.length >= LIMITS.resources}
          />
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" label={t('lab.editor.save')} onClick={save} />
        <Button variant="ghost" label={t('lab.editor.cancel')} onClick={onCancel} />
      </div>
    </div>
  );
}
