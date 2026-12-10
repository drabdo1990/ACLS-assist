import { useEffect, useState } from 'react';
import { clockNow } from '../../shared/platform/clock';

/** 1 Hz clock for the runner. Uses the hybrid wall clock so a tablet resync still shows real time. */
export function useRunClock(active: boolean): number {
  const [now, setNow] = useState(() => clockNow());

  useEffect(() => {
    if (!active) return;
    setNow(clockNow());
    const id = setInterval(() => setNow(clockNow()), 1000);
    return () => clearInterval(id);
  }, [active]);

  return now;
}
