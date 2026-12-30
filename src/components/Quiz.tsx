import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AnswerState, QuizItem } from '../types';
import {
  markedStore,
  positionStore,
  recordPick,
  toggleMarked,
  useStore,
  viewStore,
  type AnswerStore,
} from '../lib/store';
import { formatNet, score } from '../lib/scoring';
import { LETTERS } from '../lib/text';
import { href } from '../lib/router';
import { scrollBehavior } from '../lib/theme';
import { Inline } from './Inline';
import { Md } from './Md';
import { IconStar } from './Icons';

interface QuizProps {
  items: QuizItem[];
  store: AnswerStore;
  /** Key under which the current position is remembered. */
  quizKey: string;
  /** Show which topic each question is from (practice / marked / mistakes). */
  showTopic?: boolean;
  shuffle?: { on: boolean; toggle: () => void };
  onReset?: () => void;
  resetLabel?: string;
  /** Called from the last question's "Finish" button (practice). */
  onFinish?: () => void;
  extraTools?: ReactNode;
  /** Extra line under each question head (mistakes deck progress). */
  meta?: (item: QuizItem) => ReactNode;
  /** Hide the running score line (timed practice keeps it for the end). */
  hideScore?: boolean;
  emptyText?: ReactNode;
}

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

/** Keyboard shortcuts only act when the quiz is on screen (topic pages also hold notes). */
function inView(el: HTMLElement | null) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.top < window.innerHeight - 80 && r.bottom > 80;
}

export function Quiz({
  items,
  store,
  quizKey,
  showTopic,
  shuffle,
  onReset,
  resetLabel = 'Reset answers',
  onFinish,
  extraTools,
  meta,
  hideScore,
  emptyText,
}: QuizProps) {
  // Results (score, question map) and what is on screen now. They differ for topic questions and
  // Marked, where every visit starts with the answers hidden but earlier results still count.
  const answers = useStore(store.value);
  const shown = useStore(store.shown);
  const marked = useStore(markedStore);
  const view = useStore(viewStore);
  const positions = useStore(positionStore);
  const total = items.length;
  const pos = Math.min(Math.max(positions[quizKey] ?? 0, 0), Math.max(total - 1, 0));
  const setPos = useCallback(
    (n: number) => {
      const clamped = Math.min(Math.max(n, 0), Math.max(total - 1, 0));
      positionStore.set({ ...positionStore.get(), [quizKey]: clamped });
    },
    [quizKey, total],
  );

  const s = useMemo(() => score(items.map((i) => i.mcq), answers), [items, answers]);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const singleRef = useRef<HTMLElement | null>(null);

  const pick = useCallback(
    (item: QuizItem, option: number) => {
      if (store.choose(item.mcq.id, option)) recordPick(item.mcq.id, option === item.mcq.answer);
    },
    [store],
  );

  const focusCard = useCallback(
    (n: number) => {
      if (view === 'list') {
        const el = cardRefs.current[n];
        if (el) {
          el.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
          el.focus({ preventScroll: true });
        }
      } else if (singleRef.current) {
        singleRef.current.focus({ preventScroll: true });
        const top = singleRef.current.getBoundingClientRect().top;
        if (top < 100 || top > window.innerHeight * 0.6) {
          window.scrollTo({ top: window.scrollY + top - 120, behavior: scrollBehavior() });
        }
      }
    },
    [view],
  );

  const go = useCallback(
    (n: number) => {
      const clamped = Math.min(Math.max(n, 0), total - 1);
      setPos(clamped);
      requestAnimationFrame(() => focusCard(clamped));
    },
    [setPos, focusCard, total],
  );

  // Keyboard: 1-5 / A-E choose, Space shows the answer, Left/Right move.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target) || total === 0) return;
      const root = rootRef.current;
      const focusInside = !!root && e.target instanceof Node && root.contains(e.target);
      if (!focusInside && !inView(root)) return;
      const item = items[pos];
      if (!item) return;
      const key = e.key;
      const n = item.mcq.options.length;
      let opt = -1;
      if (/^[1-9]$/.test(key)) opt = Number(key) - 1;
      else if (/^[a-hA-H]$/.test(key)) opt = key.toLowerCase().charCodeAt(0) - 97;
      if (opt >= 0 && opt < n) {
        e.preventDefault();
        pick(item, opt);
        return;
      }
      if (key === ' ' || key === 'Spacebar') {
        const t = e.target as HTMLElement | null;
        const onOption = !!t?.closest?.('.options');
        if (
          t &&
          (t.tagName === 'A' ||
            t.tagName === 'SUMMARY' ||
            (t.tagName === 'BUTTON' && !onOption) ||
            (t.getAttribute?.('role') === 'button' && !onOption) ||
            !!t.closest?.('#term-card'))
        )
          return;
        e.preventDefault();
        store.reveal(item.mcq.id);
        return;
      }
      if (key === 'ArrowRight') {
        e.preventDefault();
        if (pos < total - 1) go(pos + 1);
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        if (pos > 0) go(pos - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items, pos, total, store, go, pick]);

  if (total === 0) {
    return <p className="empty">{emptyText ?? 'No questions here yet.'}</p>;
  }

  const scoreLine = hideScore ? null : (
    <p className="score-line num">
      {s.attempted ? (
        <>
          <b>{s.correct}</b> of <b>{s.attempted}</b> right, net <b>{formatNet(s.net)}</b>.{' '}
        </>
      ) : null}
      <span>
        {s.seen} of {s.total} seen
      </span>
    </p>
  );

  const renderCard = (item: QuizItem, i: number, single: boolean) => (
    <QuestionCard
      key={item.mcq.id}
      item={item}
      index={i}
      total={total}
      state={shown[item.mcq.id]}
      isMarked={marked.includes(item.mcq.id)}
      active={!single && i === pos}
      showTopic={showTopic}
      meta={meta?.(item)}
      onChoose={(o) => {
        if (!single) setPos(i);
        pick(item, o);
      }}
      onReveal={() => {
        if (!single) setPos(i);
        store.reveal(item.mcq.id);
      }}
      onHide={() => store.hide(item.mcq.id)}
      onMark={() => toggleMarked(item.mcq.id)}
      onFocus={() => {
        if (!single && i !== pos) setPos(i);
      }}
      cardRef={(el) => {
        if (single) singleRef.current = el;
        else cardRefs.current[i] = el;
      }}
      footer={
        single ? (
          <div className="nav-row">
            <button type="button" className="btn" onClick={() => go(pos - 1)} disabled={pos === 0}>
              Previous
            </button>
            {pos < total - 1 ? (
              <button type="button" className="btn btn-primary" onClick={() => go(pos + 1)}>
                Next question
              </button>
            ) : onFinish ? (
              <button type="button" className="btn btn-primary" onClick={onFinish}>
                Finish and see score
              </button>
            ) : (
              <button type="button" className="btn" disabled>
                Last question
              </button>
            )}
          </div>
        ) : null
      }
    />
  );

  return (
    <div className="quiz" ref={rootRef}>
      <div className="quiz-tools">
        <div className="seg" role="group" aria-label="Question layout">
          <button type="button" aria-pressed={view === 'single'} onClick={() => viewStore.set('single')}>
            One at a time
          </button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => viewStore.set('list')}>
            Full list
          </button>
        </div>
        {shuffle && (
          <button type="button" className="chip" aria-pressed={shuffle.on} onClick={shuffle.toggle}>
            {shuffle.on ? 'Shuffled' : 'Shuffle order'}
          </button>
        )}
        {onReset && (
          <button type="button" className="chip chip-danger" onClick={onReset}>
            {resetLabel}
          </button>
        )}
        {extraTools}
      </div>
      {scoreLine}

      {view === 'single' ? (
        <>
          {renderCard(items[pos], pos, true)}
          <Navigator items={items} answers={answers} marked={marked} pos={pos} onGo={go} />
          <p className="kbd-hint">Keys: 1 to 5 or A to E pick an option, Space shows the answer, left and right arrows move.</p>
        </>
      ) : (
        <>
          <div className="card-list">{items.map((it, i) => renderCard(it, i, false))}</div>
          {onFinish && (
            <div className="finish-row">
              <button type="button" className="btn btn-primary" onClick={onFinish}>
                Finish and see score
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export interface CardProps {
  item: QuizItem;
  index: number;
  total: number;
  state?: AnswerState;
  isMarked: boolean;
  active: boolean;
  showTopic?: boolean;
  meta?: ReactNode;
  onChoose: (o: number) => void;
  onReveal: () => void;
  onHide: () => void;
  onMark: () => void;
  onFocus: () => void;
  cardRef: (el: HTMLElement | null) => void;
  footer: ReactNode;
}

export function QuestionCard({
  item,
  index,
  total,
  state,
  isMarked,
  active,
  showTopic,
  meta,
  onChoose,
  onReveal,
  onHide,
  onMark,
  onFocus,
  cardRef,
  footer,
}: CardProps) {
  const { mcq } = item;
  const revealed = !!state?.r || typeof state?.c === 'number';
  const chosen = typeof state?.c === 'number' ? state.c : undefined;
  const correct = chosen !== undefined && chosen === mcq.answer;
  const qid = `q-${mcq.id}`;

  return (
    <article
      className={`qcard${active ? ' active' : ''}${revealed ? ' revealed' : ''}`}
      ref={cardRef}
      tabIndex={-1}
      aria-labelledby={qid}
      onFocusCapture={onFocus}
    >
      <div className="qhead">
        <span className="qnum num">
          Question {index + 1} of {total}
        </span>
        {showTopic && (
          <a className="qtopic" href={href.topic(item.topicId)}>
            {item.topicTitle}
          </a>
        )}
        {mcq.often && <span className="often">Asked often</span>}
        {mcq.level === 'extra' && showTopic && <span className="qlevel">Extra</span>}
      </div>
      {meta && <p className="qmeta">{meta}</p>}
      <div id={qid} className="qtext">
        <Md breaks>{mcq.q}</Md>
      </div>
      <div className="options" role="group" aria-label="Options">
        {mcq.options.map((o, i) => {
          const isAns = i === mcq.answer;
          const isChosen = i === chosen;
          let cls = 'opt';
          let mark = '';
          if (revealed) {
            if (isAns) {
              cls += ' opt-correct';
              mark = '✓';
            } else if (isChosen) {
              cls += ' opt-wrong';
              mark = '✗';
            } else cls += ' opt-dim';
          }
          if (isChosen) cls += ' opt-chosen';
          return (
            <button
              type="button"
              key={i}
              className={cls}
              aria-pressed={isChosen}
              aria-disabled={revealed}
              onClick={() => !revealed && onChoose(i)}
            >
              <span className="opt-letter" aria-hidden="true">
                {LETTERS[i]}
              </span>
              <span className="opt-text">
                <span className="sr-only">Option {LETTERS[i]}: </span>
                <Inline text={o} />
                {revealed && isAns && <span className="sr-only"> (correct answer)</span>}
                {revealed && isChosen && !isAns && <span className="sr-only"> (your answer, wrong)</span>}
              </span>
              {mark && (
                <span className="opt-mark" aria-hidden="true">
                  {mark}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="reveal-row">
        {revealed ? (
          <button type="button" className="btn btn-reveal" onClick={onHide}>
            Hide answer
          </button>
        ) : (
          <button type="button" className="btn btn-reveal" onClick={onReveal}>
            Show answer
          </button>
        )}
        <button type="button" className={`btn btn-mark${isMarked ? ' on' : ''}`} aria-pressed={isMarked} onClick={onMark}>
          <IconStar filled={isMarked} />
          {isMarked ? 'Marked' : 'Mark'}
        </button>
      </div>
      {!revealed && <p className="reveal-hint">Tap an option to check it, or show the answer.</p>}

      {/* Always present so screen readers announce the result when it appears. */}
      <div aria-live="polite" className="answer-live">
        {revealed && (
          <div className="answer">
            {chosen !== undefined && (
              <p className={`verdict ${correct ? 'ok' : 'bad'}`}>
                {correct ? '✓ Correct' : `✗ Wrong: you picked ${LETTERS[chosen]}`}
              </p>
            )}
            <p className="answer-line">
              <b>Answer {LETTERS[mcq.answer]}:</b> <Inline text={mcq.options[mcq.answer]} />
            </p>
            {mcq.explain && (
              <Md breaks className="explain">
                {mcq.explain}
              </Md>
            )}
            {((mcq.src && /^https?:\/\//.test(mcq.src)) || (mcq.tag && showTopic)) && (
              <p className="answer-meta">
                {mcq.src && /^https?:\/\//.test(mcq.src) && (
                  <a href={mcq.src} target="_blank" rel="noopener noreferrer">
                    Source
                  </a>
                )}
                {mcq.tag && showTopic && <span className="muted">{mcq.tag}</span>}
              </p>
            )}
          </div>
        )}
      </div>
      {footer}
    </article>
  );
}

function Navigator({
  items,
  answers,
  marked,
  pos,
  onGo,
}: {
  items: QuizItem[];
  answers: Record<string, AnswerState>;
  marked: string[];
  pos: number;
  onGo: (n: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className="navigator" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>Jump to a question</summary>
      {open && (
        <div className="nav-grid">
          {items.map((it, i) => {
            const a = answers[it.mcq.id];
            let st = 'unseen';
            let label = 'not seen';
            if (typeof a?.c === 'number') {
              st = a.c === it.mcq.answer ? 'right' : 'wrong';
              label = st === 'right' ? 'correct' : 'wrong';
            } else if (a?.r) {
              st = 'peek';
              label = 'answer shown';
            }
            const star = marked.includes(it.mcq.id);
            return (
              <button
                type="button"
                key={it.mcq.id}
                className={`nav-dot ${st}${i === pos ? ' current' : ''}`}
                onClick={() => onGo(i)}
                aria-label={`Question ${i + 1}, ${label}${star ? ', marked' : ''}`}
                aria-current={i === pos ? 'true' : undefined}
              >
                {i + 1}
                {st === 'right' && <span className="nav-sym" aria-hidden="true">✓</span>}
                {st === 'wrong' && <span className="nav-sym" aria-hidden="true">✗</span>}
                {star && <span className="nav-star" aria-hidden="true">★</span>}
              </button>
            );
          })}
        </div>
      )}
      <p className="nav-legend">
        <span className="lg right" /> correct <span className="lg wrong" /> wrong <span className="lg peek" /> shown{' '}
        <span className="lg unseen" /> not seen
      </p>
    </details>
  );
}
