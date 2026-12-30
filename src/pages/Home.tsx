import { useEffect, useMemo, useState } from 'react';
import { CONTENT_AS_OF, GLOSSARY, GROUPS, LOAD_BY_TOPIC, PATTERNS, TOPIC_BY_ID, TOPICS, TOTALS } from '../data';
import { isCore } from '../content';
import { formatMinutes, plural } from '../lib/reading';
import { daysToExam, formatDate } from '../lib/dates';
import { href } from '../lib/router';
import { mainAnswers, markedStore, mistakesStore, useStore } from '../lib/store';
import { score } from '../lib/scoring';
import { extractHeadings, plainInline } from '../lib/text';
import { Highlight } from '../components/Inline';
import { IconSearch } from '../components/Icons';

function useDaysLeft() {
  const [days, setDays] = useState(() => daysToExam());
  useEffect(() => {
    const t = window.setInterval(() => setDays(daysToExam()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return days;
}

interface SearchEntry {
  topicId: string;
  topicTitle: string;
  kind: 'Key point' | 'Section';
  text: string;
  lower: string;
  link: string;
}

function buildIndex(): SearchEntry[] {
  const out: SearchEntry[] = [];
  for (const t of TOPICS) {
    for (const h of extractHeadings(t.notes)) {
      if (h.level < 2 || h.level > 3) continue;
      out.push({
        topicId: t.id,
        topicTitle: t.title,
        kind: 'Section',
        text: h.text,
        lower: h.text.toLowerCase(),
        link: href.topic(t.id, 'notes', h.slug),
      });
    }
    for (const k of t.keyPoints) {
      const text = plainInline(k);
      out.push({
        topicId: t.id,
        topicTitle: t.title,
        kind: 'Key point',
        text,
        lower: text.toLowerCase(),
        link: href.topic(t.id, 'keypoints'),
      });
    }
  }
  return out;
}

const MAX_RESULTS = 40;

/** Notes section that lists the figures due for a new release before the exam. */
const UPDATES = { topic: 'economy-data', heading: 'update-before-the-exam' };
const HAS_UPDATES = extractHeadings(TOPIC_BY_ID.get(UPDATES.topic)?.notes ?? '').some((h) => h.slug === UPDATES.heading);

export function Home() {
  const days = useDaysLeft();
  const answers = useStore(mainAnswers.value);
  const marked = useStore(markedStore);
  const mistakes = useStore(mistakesStore);
  const [query, setQuery] = useState('');
  const index = useMemo(buildIndex, []);
  const terms = query.trim().toLowerCase().split(/\s+/).filter((t) => t.length > 0);
  const active = query.trim().length >= 2;
  const results = useMemo(
    () => (active ? index.filter((e) => terms.every((t) => e.lower.includes(t) || e.topicTitle.toLowerCase().includes(t))) : []),
    [index, query],
  );
  const deckCount = Object.keys(mistakes).length;

  const countdown =
    days > 1 ? `${days} days to go` : days === 1 ? '1 day to go' : days === 0 ? 'the exam is today' : 'the exam is over';

  return (
    <main id="main" tabIndex={-1} className="page home">
      <header className="home-head">
        <h1>RBI Grade A General Awareness</h1>
        <p className="meta num">
          Exam on Mon 18 Jan 2027, {countdown}. General Awareness: 50 questions in 30 minutes, 1/3 mark off for each wrong
          answer.
        </p>
      </header>

      <p className="start-row">
        <a className="btn btn-primary btn-lg" href={href.practice()}>
          Start a mixed quiz
        </a>
      </p>

      <p className="totals num">
        Your full load: crash course <b>{formatMinutes(TOTALS.kpMin)}</b>, all notes <b>{formatMinutes(TOTALS.notesMin)}</b>,{' '}
        <b>{TOTALS.core}</b> must-do questions
        {TOTALS.extra > 0 && <> (plus {TOTALS.extra} optional extra)</>}.
      </p>

      <ul className="quick-links" aria-label="Revision tools">
        <li>
          <a href={href.summary()}>
            <span className="ql-title">Crash course</span>
            <span className="ql-sub num">
              Every topic&rsquo;s {TOTALS.keyPoints} key points on one page, {formatMinutes(TOTALS.kpMin)} read
            </span>
          </a>
        </li>
        {GLOSSARY.entries.length > 0 && (
          <li>
            <a href={href.terms()}>
              <span className="ql-title">Key terms</span>
              <span className="ql-sub num">
                {GLOSSARY.entries.length} terms with full forms and plain meanings, like repo, SDF, CET1 and UDGAM
              </span>
            </a>
          </li>
        )}
        <li>
          <a href={href.mistakes()}>
            <span className="ql-title">Revise my mistakes</span>
            <span className="ql-sub num">
              {deckCount ? `${plural(deckCount, 'question')} to try again` : 'Empty. Questions you get wrong collect here.'}
            </span>
          </a>
        </li>
        {PATTERNS && (
          <li>
            <a href={href.patterns()}>
              <span className="ql-title">Most asked</span>
              <span className="ql-sub">Themes that repeat in past RBI and similar papers</span>
            </a>
          </li>
        )}
        {HAS_UPDATES && (
          <li>
            <a href={href.topic(UPDATES.topic, 'notes', UPDATES.heading)}>
              <span className="ql-title">Update before the exam</span>
              <span className="ql-sub">Figures that get a new release before 18 Jan, with the dates</span>
            </a>
          </li>
        )}
        <li>
          <a href={href.marked()}>
            <span className="ql-title">Marked questions</span>
            <span className="ql-sub num">{marked.length ? `${marked.length} marked` : 'Mark any question to collect it here'}</span>
          </a>
        </li>
      </ul>

      <div className="search">
        <label htmlFor="search" className="sr-only">
          Search key points and note headings
        </label>
        <span className="search-icon" aria-hidden="true">
          <IconSearch />
        </span>
        <input
          id="search"
          type="search"
          placeholder="Search key points and headings, e.g. repo, UPI, SEBI"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>

      {active ? (
        <section className="search-results">
          <p className="muted small" aria-live="polite">
            {results.length === 0
              ? 'No matches.'
              : `${results.length} match${results.length === 1 ? '' : 'es'}${results.length > MAX_RESULTS ? ` (showing ${MAX_RESULTS})` : ''}`}
          </p>
          <ul className="result-list">
            {results.slice(0, MAX_RESULTS).map((r, i) => (
              <li key={i}>
                <a href={r.link} className="result">
                  <span className="result-meta">
                    {r.topicTitle}, {r.kind.toLowerCase()}
                  </span>
                  <span className="result-text">
                    <Highlight text={r.text} terms={terms} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        GROUPS.map((g) => (
          <section key={g.group} className="group" aria-labelledby={`g-${g.group}`}>
            <h2 className="group-title" id={`g-${g.group}`}>
              {g.group}
            </h2>
            <ul className="topic-list">
              {g.topics.map((t) => {
                const l = LOAD_BY_TOPIC.get(t.id)!;
                const s = score(t.mcqs.filter(isCore), answers);
                return (
                  <li key={t.id}>
                    <a className="topic-row" href={href.topic(t.id)}>
                      <span className="topic-title">
                        {t.title}
                      </span>
                      {t.blurb && <span className="topic-blurb">{t.blurb}</span>}
                      <span className="topic-load num">
                        Key points {formatMinutes(l.kpMin)}, notes {formatMinutes(l.notesMin)}, {plural(l.core, 'must-do question')}
                        {l.extra > 0 && `, ${l.extra} extra`}
                      </span>
                      <span className="topic-progress num">
                        {s.attempted ? `${s.attempted}/${s.total} attempted, ${s.correct} correct` : 'Not started'}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <footer className="foot muted small">
        {CONTENT_AS_OF && <>Content checked up to {formatDate(CONTENT_AS_OF)}. </>}
        Progress is saved in this browser only. Each topic lists its sources at the bottom.
      </footer>
    </main>
  );
}
