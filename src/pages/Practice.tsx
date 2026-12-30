import { useEffect, useMemo, useState } from 'react';
import { ALL_ITEMS, GROUPS, ITEM_BY_ID, TOPICS } from '../data';
import { isCore } from '../content';
import {
  markedStore,
  mistakesStore,
  positionStore,
  practiceAnswers,
  practicePrefs,
  practiceStore,
  useStore,
  type PracticeSession,
} from '../lib/store';
import { formatNet, score } from '../lib/scoring';
import { newSeed, seededShuffle } from '../lib/shuffle';
import { formatClock, pauseTimer, remainingSec, resumeTimer, SECONDS_PER_QUESTION, startTimer, usedMs } from '../lib/timer';
import { href } from '../lib/router';
import { practicePool } from '../lib/practice';
import { scrollBehavior } from '../lib/theme';
import type { QuizItem } from '../types';
import { Quiz } from '../components/Quiz';

const SIZES = [10, 25, 50];
const QUIZ_KEY = 'practice';

export function Practice() {
  const session = useStore(practiceStore);
  const marked = useStore(markedStore);
  const mistakes = useStore(mistakesStore);
  // Practice always opens on the setup page; a set in progress or a finished one is one tap away.
  const [showSession, setShowSession] = useState(false);

  const items: QuizItem[] = useMemo(
    () => (session ? session.ids.map((id) => ITEM_BY_ID.get(id)).filter((x): x is QuizItem => !!x) : []),
    [session],
  );
  const answers = useStore(practiceAnswers.value);

  if (!session || items.length === 0 || !showSession) {
    const answered = items.filter((i) => typeof answers[i.mcq.id]?.c === 'number').length;
    return (
      <main id="main" tabIndex={-1} className="page practice">
        <header className="page-head">
          <h1>Practice</h1>
        </header>
        <ul className="practice-links">
          <li>
            <a href={href.mistakes()}>
              My mistakes <span className="num">({Object.keys(mistakes).length})</span>
            </a>
          </li>
          <li>
            <a href={href.marked()}>
              Marked <span className="num">({marked.length})</span>
            </a>
          </li>
          {session && items.length > 0 && (
            <li>
              <button type="button" className="link-btn" onClick={() => setShowSession(true)}>
                {session.finished ? 'See last result' : `Back to the current set (${answered} of ${items.length} answered)`}
              </button>
            </li>
          )}
        </ul>
        <h2 className="setup-h">Mixed quiz</h2>
        <p className="meta">
          Random questions from the topics you pick, scored like the exam: 1 mark for a right answer, 1/3 off for a wrong
          one, 0 for a skip. In the exam, General Awareness is 50 questions in 30 minutes.
        </p>
        <Setup onStart={() => setShowSession(true)} />
      </main>
    );
  }

  return <Session session={session} items={items} onNew={() => setShowSession(false)} />;
}

function Setup({ onStart }: { onStart: () => void }) {
  const prefs = useStore(practicePrefs);
  const size = SIZES.includes(prefs.size) ? prefs.size : 25;
  const picked = useMemo(() => new Set(TOPICS.map((t) => t.id).filter((id) => !prefs.off.includes(id))), [prefs.off]);
  const pool = useMemo(() => practicePool(ALL_ITEMS, picked, prefs.extra), [picked, prefs.extra]);
  const setPrefs = (patch: Partial<typeof prefs>) => practicePrefs.set({ ...practicePrefs.get(), ...patch });

  const toggle = (ids: string[], on: boolean) => {
    const off = new Set(prefs.off);
    ids.forEach((id) => (on ? off.delete(id) : off.add(id)));
    setPrefs({ off: [...off] });
  };

  const count = Math.min(size, pool.length);
  const start = () => {
    if (!pool.length) return;
    const chosen = seededShuffle(pool, newSeed()).slice(0, size);
    practiceAnswers.clear();
    positionStore.set({ ...positionStore.get(), [QUIZ_KEY]: 0 });
    const groups = GROUPS.filter((g) => g.topics.some((t) => picked.has(t.id))).map((g) => g.group);
    const next: PracticeSession = {
      ids: chosen.map((c) => c.mcq.id),
      startedAt: new Date().toISOString(),
      label: groups.length === GROUPS.length ? 'All topics' : groups.join(', '),
    };
    if (prefs.timer) next.timer = startTimer(chosen.length, Date.now());
    practiceStore.set(next);
    onStart();
  };

  return (
    <div className="setup">
      <fieldset className="field">
        <legend>How many questions?</legend>
        <div className="seg" role="group" aria-label="Number of questions">
          {SIZES.map((n) => (
            <button type="button" key={n} aria-pressed={size === n} onClick={() => setPrefs({ size: n })}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>Options</legend>
        <label className="check">
          <input type="checkbox" checked={prefs.extra} onChange={(e) => setPrefs({ extra: e.target.checked })} />
          <span>Include extra practice questions (off means must-do questions only)</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.timer} onChange={(e) => setPrefs({ timer: e.target.checked })} />
          <span>
            Exam-pace timer: {SECONDS_PER_QUESTION} seconds a question
            {prefs.timer && count > 0 && <span className="muted num"> ({formatClock(count * SECONDS_PER_QUESTION)} in total)</span>}
          </span>
        </label>
      </fieldset>

      <fieldset className="field">
        <legend>Topics</legend>
        <div className="pick-all">
          <button type="button" className="chip" onClick={() => setPrefs({ off: [] })}>
            Select all
          </button>
          <button type="button" className="chip" onClick={() => setPrefs({ off: TOPICS.map((t) => t.id) })}>
            Clear
          </button>
        </div>
        {GROUPS.map((g) => {
          const ids = g.topics.map((t) => t.id);
          const all = ids.every((id) => picked.has(id));
          const some = ids.some((id) => picked.has(id));
          return (
            <div key={g.group} className="pick-group">
              <label className="check group-check">
                <input
                  type="checkbox"
                  checked={all}
                  ref={(el) => {
                    if (el) el.indeterminate = some && !all;
                  }}
                  onChange={(e) => toggle(ids, e.target.checked)}
                />
                <span>{g.group}</span>
              </label>
              <div className="pick-topics">
                {g.topics.map((t) => {
                  const n = t.mcqs.filter((m) => prefs.extra || isCore(m)).length;
                  return (
                    <label key={t.id} className="check">
                      <input type="checkbox" checked={picked.has(t.id)} onChange={(e) => toggle([t.id], e.target.checked)} />
                      <span>
                        {t.title} <span className="muted num">({n})</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </fieldset>

      <div className="setup-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={!pool.length}>
          Start {count} question{count === 1 ? '' : 's'}
          {prefs.timer && count > 0 ? `, ${formatClock(count * SECONDS_PER_QUESTION)}` : ''}
        </button>
        <p className="muted small num">{pool.length} questions available in your selection.</p>
      </div>
    </div>
  );
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}

function Session({ session, items, onNew }: { session: PracticeSession; items: QuizItem[]; onNew: () => void }) {
  const answers = useStore(practiceAnswers.value);
  const finished = !!session.finished;
  const timer = session.timer;
  const paused = !!timer && timer.since === null && !finished;

  const s = score(
    items.map((i) => i.mcq),
    answers,
  );

  const finish = (timedOut = false) => {
    const cur = practiceStore.get();
    if (!cur || cur.finished) return;
    const t = cur.timer ? pauseTimer(cur.timer, Date.now()) : undefined;
    practiceStore.set({ ...cur, finished: true, timer: t, timedOut });
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };


  const markWrong = () => {
    const wrongIds = items
      .filter((i) => typeof answers[i.mcq.id]?.c === 'number' && answers[i.mcq.id].c !== i.mcq.answer)
      .map((i) => i.mcq.id);
    const cur = new Set(markedStore.get());
    wrongIds.forEach((id) => cur.add(id));
    markedStore.set([...cur]);
  };

  const skipped = s.total - s.attempted;
  const accuracy = s.attempted ? Math.round((s.correct / s.attempted) * 100) : 0;
  const usedSec = timer ? Math.min(timer.limit, Math.round(usedMs(timer, Date.now()) / 1000)) : 0;

  // Leaving the page or closing the tab pauses the clock, so time away doesn't count.
  useEffect(() => {
    const pause = () => {
      const cur = practiceStore.get();
      if (cur?.timer && !cur.finished && cur.timer.since !== null) practiceStore.set({ ...cur, timer: pauseTimer(cur.timer, Date.now()) });
    };
    window.addEventListener('pagehide', pause);
    return () => {
      window.removeEventListener('pagehide', pause);
      pause();
    };
  }, []);

  return (
    <main id="main" tabIndex={-1} className="page practice">
      <header className="page-head">
        <h1>Mixed quiz</h1>
        <p className="meta num">
          {items.length} questions from {session.label === 'All topics' ? 'all topics' : session.label}
          {timer ? `, timed at ${SECONDS_PER_QUESTION} seconds a question` : ''}.
        </p>
      </header>

      {timer && !finished && <TimerBar onTimeUp={() => finish(true)} onFinish={() => finish(false)} />}

      {finished && (
        <section className="result-card" aria-labelledby="score-h">
          <h2 id="score-h">{session.timedOut ? 'Time is up. Your score' : 'Your score'}</h2>
          <dl className="stats num" aria-live="polite">
            <div>
              <dt>Correct</dt>
              <dd className="ok">✓ {s.correct}</dd>
            </div>
            <div>
              <dt>Wrong</dt>
              <dd className="bad">✗ {s.wrong}</dd>
            </div>
            <div>
              <dt>Skipped</dt>
              <dd>{skipped}</dd>
            </div>
            <div>
              <dt>Net score</dt>
              <dd>
                {formatNet(s.net)} <span className="muted small">of {s.total}</span>
              </dd>
            </div>
          </dl>
          <p className="muted small num">
            Net = correct minus wrong &divide; 3. Accuracy {accuracy}% of attempted. Questions you only revealed count as
            skipped.
            {timer && ` Time used ${formatClock(usedSec)} of ${formatClock(timer.limit)}.`}
          </p>
          <div className="row-actions">
            <button type="button" className="btn btn-primary" onClick={onNew}>
              New set
            </button>
            {s.wrong > 0 && (
              <a className="btn" href={href.mistakes()}>
                Revise mistakes
              </a>
            )}
            {s.wrong > 0 && (
              <button type="button" className="btn" onClick={markWrong}>
                Mark the {s.wrong} wrong
              </button>
            )}
          </div>
          <p className="muted small">Review the questions below.</p>
        </section>
      )}

      {paused ? (
        <p className="empty">The clock is stopped and the questions are hidden. Press Resume when you are ready.</p>
      ) : (
        <Quiz
          items={items}
          store={practiceAnswers}
          quizKey={QUIZ_KEY}
          showTopic
          hideScore={!!timer && !finished}
          onFinish={finished ? undefined : () => finish(false)}
          extraTools={
            <button type="button" className="chip" onClick={onNew}>
              New set
            </button>
          }
        />
      )}
    </main>
  );
}

/** Sticky countdown with Pause / Resume. Re-renders on its own so the questions do not. */
function TimerBar({ onTimeUp, onFinish }: { onTimeUp: () => void; onFinish: () => void }) {
  const session = useStore(practiceStore);
  const timer = session?.timer;
  const running = !!timer && timer.since !== null;
  const now = useNow(running);
  const left = timer ? remainingSec(timer, now) : 0;

  useEffect(() => {
    if (running && left <= 0) onTimeUp();
  }, [running, left]);

  if (!timer) return null;
  const setTimer = (fn: typeof pauseTimer) => {
    const cur = practiceStore.get();
    if (cur?.timer) practiceStore.set({ ...cur, timer: fn(cur.timer, Date.now()) });
  };
  return (
    <div className={`timer-bar${left <= 60 ? ' low' : ''}`} role="timer" aria-label="Time left">
      <span className="timer-text num">
        {running ? 'Time left ' : 'Paused at '}
        <b>{formatClock(left)}</b>
      </span>
      <span className="timer-actions">
        {running ? (
          <button type="button" className="btn" onClick={() => setTimer(pauseTimer)}>
            Pause
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setTimer(resumeTimer)}>
            Resume
          </button>
        )}
        <button type="button" className="btn" onClick={onFinish}>
          Finish now
        </button>
      </span>
    </div>
  );
}
