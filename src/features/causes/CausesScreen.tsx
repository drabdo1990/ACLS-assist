import { useCodeStore } from '../code';
import { CausesGrid } from './CausesGrid';
import { PocusChecklist } from './PocusChecklist';
import { PostRoscBundle } from './PostRoscBundle';

/** Screen 2 — reversible causes, POCUS, and (after ROSC) the post-ROSC bundle on top. */
export function CausesScreen() {
  const rosc = useCodeStore((s) => s.status === 'rosc');

  return (
    <div className="flex flex-col gap-3">
      {rosc ? <PostRoscBundle /> : null}
      <CausesGrid />
      <PocusChecklist />
      {rosc ? null : <PostRoscBundle />}
    </div>
  );
}
