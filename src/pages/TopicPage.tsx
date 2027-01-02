import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import type { Topic } from '../types';
import { LOAD_BY_TOPIC, nextTopic, REPEATS_BY_TOPIC, topicLoad } from '../data';
import { isCore } from '../content';
import { formatDate } from '../lib/dates';
import { href, setHashQuietly, tabOf, type TopicSection, type TopicTab } from '../lib/router';
import { extractHeadings } from '../lib/text';
import { formatMinutes, plural } from '../lib/reading';
import { score } from '../lib/scoring';
import {
  mainAnswers,
  markRead,
  positionStore,
  setLastPlace,
  shuffleStore,
  useStore,
} from '../lib/store';
import { newSeed, seededShuffle } from '../lib/shuffle';
import { Md } from '../components/Md';
import { Quiz } from '../components/Quiz';
import { ClozeToggle, KeyPointList } from '../components/KeyPoints';
import { scrollToId, Toc } from '../components/Toc';
import { storyMinutes, topicStory } from '../stories';
import { VideoList } from '../components/Videos';
import { videosFor } from '../videos';
import { TopicList, topicTabStore } from '../components/TopicNav';

type McqSet = 'core' | 'extra';

const TABS: { tab: TopicTab; label: string }[] = [
  { tab: 'crash', label: 'Crash course' },
  { tab: 'notes', label: 'Notes' },
  { tab: 'questions', label: 'Questions' },
];

export function TopicPage({ topic, section, heading }: { topic: Topic; section?: TopicSection; heading?: string }) {
  const load = LOAD_BY_TOPIC.get(topic.id) ?? topicLoad(topic);
  const repeats = REPEATS_BY_TOPIC.get(topic.id) ?? [];
  const next = nextTopic(topic.id);
  const [tab, setTab] = useState<TopicTab>(() => tabOf(section));
  const [set, setSet] = useState<McqSet>(section === 'extra' && load.extra > 0 ? 'extra' : 'core');
  const answers = useStore(mainAnswers.value);
  const coreMcqs = useMemo(() => topic.mcqs.filter(isCore), [topic]);
  const done = score(coreMcqs, answers).attempted;

  // Each tab keeps its own scroll spot during the visit.
  const spots = useRef(new Map<TopicTab, number>());

  // Follow the address (Back, Forward, links to a part or a notes heading).
  useEffect(() => {
    setTab(tabOf(section));
    if (section === 'mcq') setSet('core');
    if (section === 'extra' && load.extra > 0) setSet('extra');
    if (heading) requestAnimationFrame(() => scrollToId(`h-${heading}`, false));
  }, [section, heading]);

  useEffect(() => {
    topicTabStore.set(tab);
    if (tab !== 'notes') setLastPlace({ topic: topic.id, tab });
    else if (!heading) setLastPlace({ topic: topic.id, tab });
  }, [tab]);

  /** Changing tabs replaces the address, so it adds no Back step. */
  const switchTab = (t: TopicTab, e?: MouseEvent) => {
    e?.preventDefault();
    if (t === tab) return;
    spots.current.set(tab, window.scrollY);
    setHashQuietly(href.tab(topic.id, t));
    flushSync(() => setTab(t));
    window.scrollTo(0, spots.current.get(t) ?? 0);
  };

  const story = topicStory(topic.id);
  const noteHeadings = useMemo(() => extractHeadings(topic.notes).filter((h) => h.level <= 2), [topic]);
  const noteItems = noteHeadings.map((h) => ({ id: `h-${h.slug}`, label: h.text, hash: href.topic(topic.id, 'notes', h.slug) }));

  const sidebar =
    tab === 'notes' ? (
      <Toc items={noteItems} variant="desktop" />
    ) : (
      <nav className="toc-desktop" aria-label="All topics">
        <p className="toc-title">{tab === 'crash' ? 'Crash course' : 'Topics'}</p>
        <TopicList current={topic.id} tab={tab} />
      </nav>
    );

  return (
    <div className="with-toc">
      {sidebar}
      <main id="main" tabIndex={-1} className={`page topic tab-${tab}`}>
        <header className="page-head topic-head">
          <h1>{topic.title}</h1>
          {topic.asOf && <p className="meta">Checked up to {formatDate(topic.asOf)}.</p>}
        </header>

        <nav className="tabs" aria-label="Parts of this topic">
          {TABS.map(({ tab: t, label }) => (
            <a
              key={t}
              href={href.tab(topic.id, t)}
              aria-current={t === tab ? 'page' : undefined}
              className={t === tab ? 'current' : undefined}
              onClick={(e) => switchTab(t, e)}
            >
              {label}
              {t === 'questions' && (
                <span className="tab-count num">
                  {done}/{coreMcqs.length}
                </span>
              )}
            </a>
          ))}
        </nav>

        {tab === 'crash' && (
          <section className="tabpanel" aria-label="Crash course">
            {story && (
              <a className="card card-story" href={href.story(story.id)}>
                <span className="card-kicker num">Read this topic as a story, {storyMinutes(story)} min</span>
                <span className="card-title">{story.title}</span>
              </a>
            )}
            <VideoList videos={videosFor(topic.id)} />
            <p className="tab-lead num">{plural(topic.keyPoints.length, 'point')} to remember</p>
            {topic.keyPoints.length > 0 ? (
              <>
                <ClozeToggle />
                <KeyPointList points={topic.keyPoints} numbered />
              </>
            ) : (
              <p className="empty">The crash course for this topic is not ready yet.</p>
            )}
            <div className="next-row">
              <a className="btn btn-primary btn-lg" href={next ? href.tab(next.id, 'crash') : href.home()} onClick={() => markRead(topic.id, 'cc')}>
                {next ? `Next topic: ${next.title}` : 'Finish crash course'}
              </a>
              <p className="quiet-links">
                <a href={href.tab(topic.id, 'notes')} onClick={(e) => switchTab('notes', e)}>
                  Full notes on this topic
                </a>
                <a href={href.tab(topic.id, 'questions')} onClick={(e) => switchTab('questions', e)}>
                  Questions on this topic
                </a>
              </p>
            </div>
          </section>
        )}

        {tab === 'notes' && (
          <section className="tabpanel notes" aria-label="Notes">
            <p className="tab-lead num">The full detail behind the points, about {formatMinutes(load.notesMin)}</p>
            {repeats.length > 0 && (
              <details className="asked">
                <summary>What past papers asked on this topic ({repeats.length})</summary>
                <ul>
                  {repeats.map((r, i) => (
                    <li key={i}>
                      <b>{r.theme}</b>
                      {r.detail && <>: {r.detail}</>}
                      {r.seen && <span className="muted small"> Seen: {r.seen}.</span>}
                    </li>
                  ))}
                </ul>
                <p className="small">
                  <a href={href.patterns()}>Answers to every most-asked theme</a>
                </p>
              </details>
            )}
            <Toc
              items={noteItems}
              title="Jump to a notes section"
              sticky
              variant="mobile"
              showActive={(it) => it.label}
              onActive={(id) => setLastPlace({ topic: topic.id, tab: 'notes', heading: id.replace(/^h-/, '') })}
            />
            {topic.notes.trim() ? (
              <Md anchors terms className="prose">
                {topic.notes}
              </Md>
            ) : (
              <p className="empty">Notes for this topic are not ready yet.</p>
            )}
            {topic.sources.length > 0 && (
              <details className="sources">
                <summary>Sources ({topic.sources.length})</summary>
                <ol>
                  {topic.sources.map((s, i) => (
                    <li key={i}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            <div className="next-row">
              <a
                className="btn btn-primary btn-lg"
                href={href.tab(topic.id, 'questions')}
                onClick={(e) => {
                  markRead(topic.id, 'notes');
                  switchTab('questions', e);
                }}
              >
                Practise this topic
              </a>
              <p className="quiet-links">
                {next ? (
                  <a href={href.tab(next.id, 'notes')} onClick={() => markRead(topic.id, 'notes')}>
                    Notes for the next topic: {next.title}
                  </a>
                ) : (
                  <a href={href.topics()}>All topics</a>
                )}
              </p>
            </div>
          </section>
        )}

        {tab === 'questions' && (
          <section className="tabpanel practise" aria-label="Questions">
            <p className="tab-lead num">
              {plural(load.core, 'must-do question')}
              {load.extra > 0 && `, plus ${load.extra} extra`}
            </p>
            <TopicQuiz topic={topic} set={set} onSet={setSet} core={load.core} extra={load.extra} />
            <div className="next-row">
              {next ? (
                <a className="btn btn-primary btn-lg" href={href.tab(next.id, 'notes')}>
                  Next topic: {next.title}
                </a>
              ) : (
                <a className="btn btn-primary btn-lg" href={href.topics()}>
                  All topics
                </a>
              )}
              {next && (
                <p className="quiet-links">
                  <a href={href.topics()}>All topics</a>
                </p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function TopicQuiz({
  topic,
  set,
  onSet,
  core,
  extra,
}: {
  topic: Topic;
  set: McqSet;
  onSet: (s: McqSet) => void;
  core: number;
  extra: number;
}) {
  const seeds = useStore(shuffleStore);
  const seedKey = set === 'extra' ? `${topic.id}:extra` : topic.id;
  const seed = seeds[seedKey];
  const quizKey = set === 'extra' ? `topic:${topic.id}:extra` : `topic:${topic.id}`;
  const mcqs = useMemo(() => topic.mcqs.filter((m) => (set === 'extra' ? !isCore(m) : isCore(m))), [topic, set]);
  const items = useMemo(() => {
    const base = mcqs.map((mcq) => ({ topicId: topic.id, topicTitle: topic.title, mcq }));
    return typeof seed === 'number' ? seededShuffle(base, seed) : base;
  }, [topic, mcqs, seed]);

  const resetPos = () => positionStore.set({ ...positionStore.get(), [quizKey]: 0 });
  const choose = (s: McqSet) => {
    onSet(s);
    setHashQuietly(href.topic(topic.id, s === 'extra' ? 'extra' : 'mcq'));
  };

  return (
    <>
      {extra > 0 && (
        <div className="seg set-switch" role="group" aria-label="Question set">
          <button type="button" aria-pressed={set === 'core'} onClick={() => choose('core')}>
            Must-do <span className="num">({core})</span>
          </button>
          <button type="button" aria-pressed={set === 'extra'} onClick={() => choose('extra')}>
            Extra practice <span className="num">({extra})</span>
          </button>
        </div>
      )}
      {set === 'extra' && <p className="muted small">Optional. Do these after the must-do set if you have time.</p>}
      <Quiz
        key={quizKey}
        items={items}
        store={mainAnswers}
        quizKey={quizKey}
        shuffle={{
          on: typeof seed === 'number',
          toggle: () => {
            const next = { ...shuffleStore.get() };
            if (typeof seed === 'number') delete next[seedKey];
            else next[seedKey] = newSeed();
            shuffleStore.set(next);
            resetPos();
          },
        }}
        resetLabel="Reset answers"
        onReset={() => {
          const what = set === 'extra' ? 'extra' : 'must-do';
          if (window.confirm(`Clear your results for the ${what} questions in "${topic.title}"? Marked questions stay marked.`)) {
            mainAnswers.clear(mcqs.map((m) => m.id));
            resetPos();
          }
        }}
      />
    </>
  );
}
