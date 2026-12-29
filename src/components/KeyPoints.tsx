import { Inline } from './Inline';
import { clozeStore, useStore } from '../lib/store';

/** Toggle for the key-point self-test. */
export function ClozeToggle() {
  const on = useStore(clozeStore);
  return (
    <label className="check cloze-toggle">
      <input type="checkbox" checked={on} onChange={(e) => clozeStore.set(e.target.checked)} />
      <span>Hide key terms</span>
    </label>
  );
}

/** Key points list. With "Hide key terms" on, bold terms are blanks until tapped. */
export function KeyPointList({ points, numbered }: { points: string[]; numbered?: boolean }) {
  const on = useStore(clozeStore);
  const items = points.map((k, i) => (
    <li key={`${on ? 'c' : 'p'}-${i}`}>
      <Inline text={k} cloze={on} />
    </li>
  ));
  return numbered ? <ol className="kp-list numbered">{items}</ol> : <ul className="kp-list">{items}</ul>;
}
