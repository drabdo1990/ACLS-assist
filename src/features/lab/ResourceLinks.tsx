import { ExternalLink } from 'lucide-react';
import { useT } from '../../shared/ui/useT';
import type { LabResource } from './domain/case';

/** External resource links: title, publisher and a Needs internet label; opens in a new tab. */
export function ResourceLinks({ resources }: { resources: LabResource[] }) {
  const { t } = useT();

  return (
    <div className="flex flex-col gap-2">
      {resources.map((r) => (
        <a
          key={r.id}
          href={r.url}
          target="_blank"
          rel="noopener noreferrer"
          dir="auto"
          className="touch-hit flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-line bg-panel2 px-4 py-3 text-start text-ink transition-colors duration-150 hover:border-line-bright hover:bg-panel3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-bright focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="break-words text-base font-bold leading-tight text-ink">{r.title}</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-mute">
              <span className="break-words">{r.source}</span>
              <span className="text-cyber">{t('lab.resource.needsInternet')}</span>
            </span>
          </span>
          <ExternalLink className="h-4 w-4 shrink-0 text-mute" aria-hidden />
        </a>
      ))}
    </div>
  );
}
