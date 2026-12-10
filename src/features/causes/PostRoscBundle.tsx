import { HeartPulse } from 'lucide-react';
import { useCodeStore } from '../code';
import { profileFor } from '../../domain/content/profiles';
import { Checklist } from './Checklist';
import { Panel } from '../../shared/ui/Panel';
import { POST_ROSC_PREFIX } from '../../domain/eventQueries';
import { useT } from '../../shared/ui/useT';

/** Post-ROSC care bundle — opens automatically when ROSC is declared. Pediatric codes get the pediatric bundle. */
export function PostRoscBundle() {
  const { t } = useT();
  const population = useCodeStore((s) => s.population);
  const rosc = useCodeStore((s) => s.status === 'rosc');
  const peds = population === 'pediatric';
  return (
    <Panel title={t('postRosc.title')} icon={HeartPulse} accent="good">
      <Checklist
        items={profileFor(population).postRoscBundle}
        category="post"
        prefix={POST_ROSC_PREFIX}
        itemKeyPrefix={peds ? 'pPostRosc' : 'postRosc'}
        disabled={!rosc}
      />
    </Panel>
  );
}
