import { Panel } from '../../shared/ui/Panel';
import { Button } from '../../shared/ui/Button';
import { useT } from '../../shared/ui/useT';
import type { MessageKey } from '../../domain/i18n/en';
import type { Course } from './domain/case';
import { TRACK_GUIDES, TRACK_LAST_CHECKED } from './content/tracks';
import { ResourceLinks } from './ResourceLinks';

/** Read-only guide for one course: what to assess, how to run the lab, references and videos. */
export function TrackGuide({ course, onBack }: { course: Course; onBack: () => void }) {
  const { t, lang } = useT();
  const guide = TRACK_GUIDES[course];
  const date = new Date(`${TRACK_LAST_CHECKED}T00:00:00Z`).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const list = (keys: MessageKey[]) => (
    <ul className="list-disc space-y-1.5 ps-5 text-sm text-ink">
      {keys.map((k) => (
        <li key={k} className="break-words">
          {t(k)}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xl font-bold text-ink">{t('lab.guide.title', { course: t(`lab.course.${course}` as MessageKey) })}</h3>
      <Panel title={t('lab.guide.assess')}>{list(guide.assessKeys)}</Panel>
      <Panel title={t('lab.guide.run')}>{list(guide.runKeys)}</Panel>
      <Panel title={t('lab.guide.references')}>
        <ResourceLinks resources={guide.references} />
      </Panel>
      <Panel title={t('lab.guide.videos')}>
        <ResourceLinks resources={guide.videos} />
      </Panel>
      <p className="text-xs text-mute">{t('lab.guide.checked', { date })}</p>
      <Button variant="ghost" label={t('lab.guide.back')} onClick={onBack} />
    </div>
  );
}
