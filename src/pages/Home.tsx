import { useEffect, useMemo, useState } from 'react';
import { CONTENT_AS_OF, GLOSSARY, PATTERNS, TOPIC_BY_ID, TOPIC_NUM, TOPIC_ORDER, TOPICS, TOTALS } from '../data';
import { daysToExam, formatDate } from '../lib/dates';
import { href, type TopicTab } from '../lib/router';
import {
  lastPlaceStore,
  markedStore,
  mistakesStore,
  readStore,
  restartCrashCourse,
  storiesReadStore,
  useStore,
  watchedStore,
  type LastPlace,
  type ReadMap,
} from '../lib/store';
import { extractHeadings, plainInline } from '../lib/text';
import { Highlight } from '../components/Inline';
import { IconSearch } from '../components/Icons';
import { VIDEOS, videoMinutes } from '../videos';
import { formatMinutes } from '../lib/reading';
import { STORIES, storyMinutes } from '../stories';
import { ReadingOrder } from './Stories';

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
  kind: 'Crash course point' | 'Notes section';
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
        kind: 'Notes section',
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
        kind: 'Crash course point',
        text,
        lower: text.toLowerCase(),
        link: href.tab(t.id, 'crash'),
      });
    }
  }
  return out;
}

const MAX_RESULTS = 40;

/** Notes section that lists the figures due for a new release before the exam. */
const UPDATES = { topic: 'economy-data', heading: 'update-before-the-exam' };
const HAS_UPDATES = extractHeadings(TOPIC_BY_ID.get(UPDATES.topic)?.notes ?? '').some((h) => h.slug === UPDATES.heading);

const TAB_WORD: Record<TopicTab, string> = { crash: 'Crash course', notes: 'Notes', questions: 'Questions' };

interface Place {
  topicId: string;
  tab: TopicTab;
  link: string;
}

/** Where Continue goes: the last place read, or the next one when that part was ticked off. */
export function continuePlace(last: LastPlace | null, read: ReadMap): Place | null {
  if (!last || !TOPIC_BY_ID.has(last.topic)) return null;
  const i = TOPIC_ORDER.findIndex((t) => t.id === last.topic);
  if (last.tab === 'crash' && read[last.topic]?.cc) {
    const next = TOPIC_ORDER.slice(i + 1).find((t) => !read[t.id]?.cc);
    return next ? { topicId: next.id, tab: 'crash', link: href.tab(next.id, 'crash') } : null;
  }
  if (last.tab === 'notes' && read[last.topic]?.notes) {
    const next = TOPIC_ORDER[i + 1];
    return next ? { topicId: next.id, tab: 'notes', link: href.tab(next.id, 'notes') } : null;
  }
  return {
    topicId: last.topic,
    tab: last.tab,
    link: last.tab === 'notes' && last.heading ? href.topic(last.topic, 'notes', last.heading) : href.tab(last.topic, last.tab),
  };
}

export function Home() {
  const days = useDaysLeft();
  const marked = useStore(markedStore);
  const mistakes = useStore(mistakesStore);
  const read = useStore(readStore);
  const last = useStore(lastPlaceStore);
  const watched = useStore(watchedStore);
  const storiesRead = useStore(storiesReadStore);
  const storiesDone = STORIES.filter((s) => storiesRead.includes(s.id)).length;
  const story = STORIES.find((s) => !storiesRead.includes(s.id)) ?? STORIES[0];
  const [query, setQuery] = useState('');
  const index = useMemo(buildIndex, []);
  const terms = query.trim().toLowerCase().split(/\s+/).filter((t) => t.length > 0);
  const active = query.trim().length >= 2;
  const results = useMemo(
    () => (active ? index.filter((e) => terms.every((t) => e.lower.includes(t) || e.topicTitle.toLowerCase().includes(t))) : []),
    [index, query],
  );
  const deckCount = Object.keys(mistakes).length;
  const n = TOPIC_ORDER.length;
  const ccRead = TOPIC_ORDER.filter((t) => read[t.id]?.cc).length;
  const notesRead = TOPIC_ORDER.filter((t) => read[t.id]?.notes).length;
  const firstUnread = TOPIC_ORDER.find((t) => !read[t.id]?.cc) ?? TOPIC_ORDER[0];
  const cont = continuePlace(last, read);
  const contTopic = cont ? TOPIC_BY_ID.get(cont.topicId) : undefined;

  const countdown =
    days > 1 ? `${days} days to go.` : days === 1 ? '1 day to go.' : days === 0 ? 'The exam is today.' : 'The exam is over.';

  return (
    <main id="main" tabIndex={-1} className="page home">
      <header className="home-head">
        <h1>RBI Grade A General Awareness</h1>
        <p className="meta num">
          {countdown} Exam on Mon 18 Jan 2027.
        </p>
      </header>

      {story && (
        <section className="read-first" aria-labelledby="read-first">
          <h2 id="read-first">Read it as a story</h2>
          <ReadingOrder />
          <a className="card card-story" href={href.story(story.id)}>
            <span className="card-kicker num">
              {storiesDone === 0 ? 'Start here' : storiesDone === STORIES.length ? 'Read again' : 'Next story'}, {formatMinutes(storyMinutes(story))}
            </span>
            <span className="card-title">{story.title}</span>
            <span className="card-sub">{story.sub}</span>
          </a>
          <p className="read-links">
            <a href={href.stories()}>
              All stories <span className="num">({storiesDone} of {STORIES.length} read)</span>
            </a>
            <a href={href.fullForms()}>All full forms in one place</a>
          </p>
        </section>
      )}

      <h2 className="home-sub">Look up and practise</h2>
      <div className="search">
        <label htmlFor="search" className="sr-only">
          Search crash course points and notes headings
        </label>
        <span className="search-icon" aria-hidden="true">
          <IconSearch />
        </span>
        <input
          id="search"
          type="search"
          placeholder="Search, e.g. repo, UPI, SEBI"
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
        <nav className="cards" aria-label="Revision">
          {cont && contTopic && (
            <a className="card card-continue" href={cont.link}>
              <span className="card-kicker">Continue</span>
              <span className="card-title num">
                {TAB_WORD[cont.tab]}, topic {TOPIC_NUM.get(cont.topicId)} of {n}
              </span>
              <span className="card-sub">{contTopic.title}</span>
            </a>
          )}
          <div className="card-wrap card-crash">
            <a className="card card-main" href={href.tab(firstUnread.id, 'crash')}>
              <span className="card-title">Crash course</span>
              <span className="card-sub">The points to remember, topic by topic.</span>
              <span className="card-status num">
                {ccRead === 0
                  ? `Start here. ${TOTALS.keyPoints} points in ${n} topics`
                  : ccRead === n
                    ? `All ${n} topics read`
                    : `${ccRead} of ${n} topics read`}
              </span>
            </a>
            {ccRead === n && (
              <button type="button" className="link-btn small" onClick={restartCrashCourse}>
                Start again
              </button>
            )}
          </div>
          {VIDEOS.length > 0 && (
            <a className="card" href={href.videos()}>
              <span className="card-title">Videos</span>
              <span className="card-sub">Watch it as a story, in Hinglish.</span>
              <span className="card-status num">
                {VIDEOS.filter((v) => watched.includes(v.id)).length} of {VIDEOS.length} watched, {videoMinutes(VIDEOS)} min in all
              </span>
            </a>
          )}
          <a className="card" href={href.topics()}>
            <span className="card-title">Topics</span>
            <span className="card-sub">Full notes and questions.</span>
            <span className="card-status num">
              {notesRead} of {n} notes read
            </span>
          </a>
          <a className="card" href={href.practice()}>
            <span className="card-title">Practice</span>
            <span className="card-sub num">
              Mixed quiz, my mistakes ({deckCount}), marked ({marked.length})
            </span>
          </a>
          {PATTERNS && (
            <a className="card" href={href.patterns()}>
              <span className="card-title">Most asked</span>
              <span className="card-sub">What past papers repeat, with answers</span>
            </a>
          )}
        </nav>
      )}

      <p className="home-links">
        {GLOSSARY.entries.length > 0 && <a href={href.terms()}>Key terms</a>}
        {HAS_UPDATES && <a href={href.topic(UPDATES.topic, 'notes', UPDATES.heading)}>Update before the exam</a>}
      </p>

      <footer className="foot muted small">
        {CONTENT_AS_OF && <>Content checked up to {formatDate(CONTENT_AS_OF)}. </>}
        Progress is saved in this browser only.
      </footer>
    </main>
  );
}
