import { useState } from 'react';
import { ITEM_BY_ID } from '../data';
import { mainAnswers, markedStore, useStore } from '../lib/store';
import { href } from '../lib/router';
import type { QuizItem } from '../types';
import { Quiz } from '../components/Quiz';

export function Marked() {
  const marked = useStore(markedStore);
  // Keep the list fixed while on this page, so un-starring doesn't make questions jump.
  const [ids] = useState(() => markedStore.get());
  const items = ids.map((id) => ITEM_BY_ID.get(id)).filter((x): x is QuizItem => !!x);
  const stillMarked = items.filter((i) => marked.includes(i.mcq.id)).length;

  return (
    <main id="main" tabIndex={-1} className="page marked">
      <header className="page-head">
        <h1>Marked questions</h1>
        <p className="meta num">
          {items.length === 0
            ? 'Nothing marked yet.'
            : `${stillMarked} marked${stillMarked !== items.length ? ` (${items.length - stillMarked} unmarked this visit)` : ''}.`}
        </p>
      </header>
      {items.length === 0 ? (
        <p className="empty">
          Tap <b>Mark</b> on any question to collect it here. Start with the{' '}
          <a href={href.practice()}>mixed practice</a> or any topic from the <a href={href.home()}>home page</a>.
        </p>
      ) : (
        <Quiz
          items={items}
          store={mainAnswers}
          quizKey="marked"
          showTopic
          extraTools={
            <button
              type="button"
              className="chip"
              onClick={() => {
                if (window.confirm('Hide all answers here so you can test yourself again?')) {
                  mainAnswers.clear(items.map((i) => i.mcq.id));
                }
              }}
            >
              Hide all answers
            </button>
          }
        />
      )}
    </main>
  );
}
