import { inlineNodes } from './Inline';
import { clozeStore, useStore } from '../lib/store';

/** Toggle for the crash course self-test. Off on each visit. */
export function ClozeToggle() {
  const on = useStore(clozeStore);
  return (
    <label className="check cloze-toggle">
      <input type="checkbox" checked={on} onChange={(e) => clozeStore.set(e.target.checked)} />
      <span>Test myself: hide the bold words</span>
    </label>
  );
}

/** Crash course points. With the self-test on, bold terms are blanks until tapped. */
export function KeyPointList({ points, numbered }: { points: string[]; numbered?: boolean }) {
  const on = useStore(clozeStore);
  // Term cards mark each glossary term at its first use in this list. Not in the self-test:
  // a card could give away a hidden answer.
  const terms = on ? undefined : new Set<string>();
  const items = points.map((k, i) => <li key={`${on ? 'c' : 'p'}-${i}`}>{inlineNodes(k, { cloze: on, terms })}</li>);
  return numbered ? <ol className="kp-list numbered">{items}</ol> : <ul className="kp-list">{items}</ul>;
}
