import { ListOrdered } from 'lucide-react';
import { useCodeStore } from '../code';
import { useT } from '../../shared/ui/useT';
import { Timeline } from './Timeline';
import { SbarExport } from './SbarExport';
import { CodeStatsPanel } from './CodeStatsPanel';
import { HistoryPanel } from '../records';
import { Panel } from '../../shared/ui/Panel';

/** View 3 — timestamped code log and SBAR export. */
export function LogScreen() {
  const { t } = useT();
  const eventCount = useCodeStore((s) => s.events.length);

  return (
    <div className="flex flex-col gap-3">
      <CodeStatsPanel />
      <SbarExport />
      <HistoryPanel />
      <Panel
        title={t('log.title', { count: eventCount })}
        icon={ListOrdered}
      >
        <Timeline />
      </Panel>
    </div>
  );
}
