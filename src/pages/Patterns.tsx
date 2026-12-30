import { useId, useMemo, useState } from 'react';
import { ANSWERS_BY_THEME, ITEM_BY_ID, PATTERNS, TOPIC_BY_ID } from '../data';
import { formatDate } from '../lib/dates';
import { href } from '../lib/router';
import { markedStore, memoryAnswerStore, recordPick, toggleMarked, useStore, type AnswerStore } from '../lib/store';
import { Md } from '../components/Md';
import { Inline } from '../components/Inline';
import { QuestionCard } from '../components/Quiz';
import { VideoList } from '../components/Videos';
import { videosFor } from '../videos';
import type { QuizItem, Repeat } from '../types';

/** Themes shown at once; the rest are folded to keep the page light. */
const TOP = 25;

/** The questions under one theme. Answers live in a store that only lasts for this visit. */
function ThemeQuestions({ items, store }: { items: QuizItem[]; store: AnswerStore }) {
  const answers = useStore(store.shown);
  const marked = useStore(markedStore);
  return (
    <div className="rep-questions">
      {items.map((item, i) => (
        <QuestionCard
          key={item.mcq.id}
          item={item}
          index={i}
          total={items.length}
          state={answers[item.mcq.id]}
          isMarked={marked.includes(item.mcq.id)}
          active={false}
          onChoose={(o) => {
            if (store.choose(item.mcq.id, o)) recordPick(item.mcq.id, o === item.mcq.answer);
          }}
          onReveal={() => store.reveal(item.mcq.id)}
          onHide={() => store.hide(item.mcq.id)}
          onMark={() => toggleMarked(item.mcq.id)}
          onFocus={() => {}}
          cardRef={() => {}}
          footer={null}
        />
      ))}
    </div>
  );
}

function RepeatRow({ r, store }: { r: Repeat; store: AnswerStore }) {
  const t = TOPIC_BY_ID.get(r.topic);
  const a = ANSWERS_BY_THEME.get(r.theme);
  const items = useMemo(
    () => [...(a?.mcqs ?? []), ...(a?.newMcqs ?? []).map((q) => q.id)].map((id) => ITEM_BY_ID.get(id)).filter((x): x is QuizItem => !!x),
    [a],
  );
  // Closed on every visit: nothing here is saved.
  const [showFacts, setShowFacts] = useState(false);
  const [showQs, setShowQs] = useState(false);
  const id = useId();
  const factsId = `${id}-facts`;
  const qsId = `${id}-qs`;
  return (
    <li className="rep">
      <p className="rep-theme">
        <b>{r.theme}</b>
      </p>
      {r.detail && <p className="rep-detail">{r.detail}</p>}
      <p className="rep-meta small">
        {r.seen && <span className="muted">Seen: {r.seen}. </span>}
        <span className="muted">{r.kind === 'update' ? 'Changes often, so check the latest figure.' : 'Static fact.'} </span>
        {t && <a href={href.tab(t.id, 'notes')}>Read: {t.title}</a>}
      </p>
      {a && (a.facts.length > 0 || items.length > 0) && (
        <div className="rep-actions">
          {a.facts.length > 0 && (
            <button
              type="button"
              className={`btn btn-reveal${showFacts ? ' on' : ''}`}
              aria-expanded={showFacts}
              aria-controls={factsId}
              onClick={() => setShowFacts((v) => !v)}
            >
              {showFacts ? 'Hide key answers' : 'Show key answers'}
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              className={`btn${showQs ? ' on' : ''}`}
              aria-expanded={showQs}
              aria-controls={qsId}
              onClick={() => setShowQs((v) => !v)}
            >
              {showQs ? 'Hide practice questions' : `Practice questions (${items.length})`}
            </button>
          )}
        </div>
      )}
      {a && showFacts && (
        <div id={factsId} className="reveal-panel rep-facts">
          <ul>
            {a.facts.map((f, i) => (
              <li key={i}>
                <Inline text={f.text} />
                {f.src && (
                  <>
                    {' '}
                    <a className="src-link small" href={f.src} target="_blank" rel="noopener noreferrer">
                      Source
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {showQs && (
        <div id={qsId} className="reveal-panel">
          <ThemeQuestions items={items} store={store} />
        </div>
      )}
    </li>
  );
}

export function Patterns() {
  const p = PATTERNS;
  // One store per visit: leaving the page (or reloading) hides every answer again.
  const store = useMemo(() => memoryAnswerStore(), []);
  if (!p) {
    return (
      <main id="main" tabIndex={-1} className="page">
        <h1>Most asked</h1>
        <p className="empty">The past-paper analysis is not ready yet.</p>
      </main>
    );
  }
  const withAnswers = p.repeats.filter((r) => ANSWERS_BY_THEME.has(r.theme)).length;
  return (
    <main id="main" tabIndex={-1} className="page patterns">
      <header className="page-head">
        <h1>Most asked</h1>
        <p className="lead">
          The themes past papers keep coming back to, most asked first.
          {withAnswers > 0 && ' Under each one: the key answers and practice questions. Answers stay hidden until you tap.'}
        </p>
        {p.asOf && <p className="meta">Checked up to {formatDate(p.asOf)}.</p>}
      </header>
      <VideoList videos={videosFor('asked')} />
      {p.repeats.length > 0 && (
        <section aria-labelledby="rep-h">
          <h2 id="rep-h">Themes that repeat, most asked first</h2>
          <p className="meta">
            Ranked by how many past papers a theme appeared in. Broad themes collect more hits, so for an RBI paper give extra
            time to RBI, banking, payments and monetary policy even when they sit lower.
          </p>
          <ol className="repeat-list">
            {p.repeats.slice(0, TOP).map((r) => (
              <RepeatRow key={r.rank} r={r} store={store} />
            ))}
          </ol>
          {p.repeats.length > TOP && (
            <details className="sources">
              <summary>Show {p.repeats.length - TOP} more themes</summary>
              <ol className="repeat-list" start={TOP + 1}>
                {p.repeats.slice(TOP).map((r) => (
                  <RepeatRow key={r.rank} r={r} store={store} />
                ))}
              </ol>
            </details>
          )}
        </section>
      )}
      {(p.intro.trim() || p.notes.trim()) && (
        <details className="sources how-set">
          <summary>How these papers are set</summary>
          {p.intro.trim() && <p>{p.intro}</p>}
          {p.notes.trim() && <Md className="prose">{p.notes}</Md>}
        </details>
      )}
      {p.sources.length > 0 && (
        <details className="sources">
          <summary>Sources ({p.sources.length})</summary>
          <ol>
            {p.sources.map((s, i) => (
              <li key={i}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </details>
      )}
    </main>
  );
}
