import { useState } from 'react';
import { ITEM_BY_ID } from '../data';
import { deckAnswers, mistakesStore, positionStore, useStore } from '../lib/store';
import { DAYS_TO_CLEAR } from '../lib/mistakes';
import { href } from '../lib/router';
import { plural } from '../lib/reading';
import type { QuizItem } from '../types';
import { Quiz } from '../components/Quiz';

export function Mistakes() {
  const deck = useStore(mistakesStore);
  // Fix the list for this visit and start with every answer hidden, so each visit re-asks.
  const [ids] = useState(() => {
    const all = Object.entries(mistakesStore.get());
    // Most recently missed first.
    all.sort((a, b) => (a[1].last < b[1].last ? 1 : a[1].last > b[1].last ? -1 : b[1].w - a[1].w));
    const list = all.map(([id]) => id).filter((id) => ITEM_BY_ID.has(id));
    deckAnswers.clear();
    positionStore.set({ ...positionStore.get(), mistakes: 0 });
    return list;
  });
  const items = ids.map((id) => ITEM_BY_ID.get(id)).filter((x): x is QuizItem => !!x);
  const left = ids.filter((id) => deck[id]).length;
  const cleared = items.length - left;

  return (
    <main id="main" tabIndex={-1} className="page mistakes">
      <header className="page-head">
        <h1>Revise my mistakes</h1>
        <p className="meta">
          Every question you answer wrong lands here. It leaves after you get it right on {DAYS_TO_CLEAR} different days, so
          come back tomorrow for the second round.
        </p>
        {items.length > 0 && (
          <p className="meta num" aria-live="polite">
            {plural(left, 'question')} in the deck{cleared > 0 && `, ${cleared} cleared this visit`}.
          </p>
        )}
      </header>
      {items.length === 0 ? (
        <p className="empty">
          Nothing to revise yet. Answer questions in any <a href={href.home()}>topic</a> or in{' '}
          <a href={href.practice()}>mixed practice</a>; the ones you get wrong come back here.
        </p>
      ) : (
        <Quiz
          items={items}
          store={deckAnswers}
          quizKey="mistakes"
          showTopic
          meta={(item) => {
            const e = deck[item.mcq.id];
            if (!e) return <span className="ok-text">✓ Cleared from the deck</span>;
            return (
              <span className="num">
                Missed {e.w === 1 ? 'once' : `${e.w} times`}. Right on {e.ok.length} of {DAYS_TO_CLEAR} days needed.
              </span>
            );
          }}
        />
      )}
    </main>
  );
}
