import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import type { Topic } from '../types';
import { LOAD_BY_TOPIC, REPEATS_BY_TOPIC, topicLoad } from '../data';
import { isCore } from '../content';
import { formatDate } from '../lib/dates';
import { href, setHashQuietly, type TopicSection } from '../lib/router';
import { extractHeadings } from '../lib/text';
import { formatMinutes, plural } from '../lib/reading';
import { mainAnswers, positionStore, shuffleStore, useStore } from '../lib/store';
import { newSeed, seededShuffle } from '../lib/shuffle';
import { Md } from '../components/Md';
import { Quiz } from '../components/Quiz';
import { ClozeToggle, KeyPointList } from '../components/KeyPoints';
import { scrollToId, Toc, type TocItem } from '../components/Toc';

type McqSet = 'core' | 'extra';

const SECTION_TARGET: Record<TopicSection, string> = {
  keypoints: 'sec-keypoints',
  notes: 'sec-notes',
  mcq: 'sec-mcq',
  extra: 'sec-mcq',
};

export function TopicPage({ topic, section, heading }: { topic: Topic; section?: TopicSection; heading?: string }) {
  const load = LOAD_BY_TOPIC.get(topic.id) ?? topicLoad(topic);
  const repeats = REPEATS_BY_TOPIC.get(topic.id) ?? [];
  const [set, setSet] = useState<McqSet>(section === 'extra' && load.extra > 0 ? 'extra' : 'core');
  const [kpOpen, setKpOpen] = useState(true);

  // Follow deep links (#/t/id/keypoints, /notes/<heading>, /mcq, /extra).
  useEffect(() => {
    if (section === 'mcq') setSet('core');
    if (section === 'extra' && load.extra > 0) setSet('extra');
    if (section === 'keypoints') setKpOpen(true);
    const target = heading ? `h-${heading}` : section ? SECTION_TARGET[section] : null;
    if (target) requestAnimationFrame(() => scrollToId(target, false));
  }, [section, heading, topic.id]);

  const noteHeadings = useMemo(() => extractHeadings(topic.notes).filter((h) => h.level <= 2), [topic]);
  const tocItems: TocItem[] = [
    { id: 'sec-keypoints', label: 'Key points', hash: href.topic(topic.id, 'keypoints') },
    ...noteHeadings.map((h) => ({ id: `h-${h.slug}`, label: h.text, hash: href.topic(topic.id, 'notes', h.slug), level: 3 })),
    { id: 'sec-mcq', label: 'Practise this topic', hash: href.topic(topic.id, 'mcq') },
  ];

  const jump = (e: MouseEvent<HTMLAnchorElement>, s: TopicSection) => {
    e.preventDefault();
    if (s === 'keypoints') setKpOpen(true);
    setHashQuietly(href.topic(topic.id, s));
    requestAnimationFrame(() => scrollToId(SECTION_TARGET[s]));
  };

  const loadLine = [
    `key points ${formatMinutes(load.kpMin)}`,
    `notes ${formatMinutes(load.notesMin)}`,
    plural(load.core, 'must-do question'),
  ];
  if (load.extra) loadLine.push(`${load.extra} extra`);

  return (
    <div className="with-toc">
      <Toc items={tocItems} variant="desktop" />
      <main id="main" tabIndex={-1} className="page topic">
        <header className="page-head">
          <h1>{topic.title}</h1>
          {topic.blurb && <p className="lead">{topic.blurb}</p>}
          <p className="meta num">
            Reading time: {loadLine.join(', ')}.
            {topic.asOf && <> Checked up to {formatDate(topic.asOf)}.</>}
          </p>
        </header>

        <nav className="secnav" aria-label="Parts of this topic">
          <a href={href.topic(topic.id, 'keypoints')} onClick={(e) => jump(e, 'keypoints')}>
            Key points
          </a>
          <a href={href.topic(topic.id, 'notes')} onClick={(e) => jump(e, 'notes')}>
            Notes
          </a>
          <a href={href.topic(topic.id, 'mcq')} onClick={(e) => jump(e, 'mcq')}>
            Questions <span className="num">({load.core})</span>
          </a>
        </nav>

        {repeats.length > 0 && (
          <section className="asked" aria-labelledby="asked-h">
            <h2 id="asked-h">Themes asked in past papers</h2>
            <ul>
              {repeats.slice(0, 5).map((r, i) => (
                <li key={i}>
                  <b>{r.theme}</b>
                  {r.detail && <>: {r.detail}</>}
                  {r.seen && <span className="muted small"> Seen: {r.seen}.</span>}
                </li>
              ))}
            </ul>
            <p className="small">
              <a href={href.patterns()}>All most-asked themes</a>
            </p>
          </section>
        )}

        <section id="sec-keypoints" className="anchor kp-section">
          <details open={kpOpen} onToggle={(e) => setKpOpen((e.target as HTMLDetailsElement).open)}>
            <summary>
              <h2>Key points</h2>
              <span className="muted small num">
                {topic.keyPoints.length} points, {formatMinutes(load.kpMin)}
              </span>
            </summary>
            {topic.keyPoints.length > 0 ? (
              <>
                <ClozeToggle />
                <KeyPointList points={topic.keyPoints} numbered />
              </>
            ) : (
              <p className="empty">Key points for this topic are not ready yet.</p>
            )}
          </details>
        </section>

        <section id="sec-notes" className="anchor notes" aria-label="Notes">
          <Toc
            items={noteHeadings.map((h) => ({ id: `h-${h.slug}`, label: h.text, hash: href.topic(topic.id, 'notes', h.slug) }))}
            title="Jump to a notes section"
            variant="mobile"
          />
          {topic.notes.trim() ? (
            <Md anchors terms className="prose">
              {topic.notes}
            </Md>
          ) : (
            <p className="empty">Notes for this topic are not ready yet.</p>
          )}
        </section>

        <section id="sec-mcq" className="anchor practise" aria-labelledby="mcq-h">
          <h2 id="mcq-h">Practise this topic</h2>
          <TopicQuiz topic={topic} set={set} onSet={setSet} core={load.core} extra={load.extra} />
        </section>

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
          if (window.confirm(`Clear your answers to the ${what} questions in "${topic.title}"? Marked questions stay marked.`)) {
            mainAnswers.clear(mcqs.map((m) => m.id));
            resetPos();
          }
        }}
      />
    </>
  );
}
