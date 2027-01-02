import { useMemo } from 'react';
import { GLOSSARY, TOPIC_ORDER } from '../data';
import type { Term } from '../lib/glossary';
import { href } from '../lib/router';
import { Toc } from '../components/Toc';
import { STORY_BY_ID } from '../stories';

/** The first sentence of a meaning, enough to know what the thing is. */
export const firstSentence = (s: string) => /^.*?[.!?](?=\s+[A-Z₹]|$)/.exec(s)?.[0] ?? s;

/** Every full form in one place, to read in one go. Meanings and sources are on the Key terms page. */
export function FullForms() {
  const groups = useMemo(() => {
    const terms = GLOSSARY.entries.filter((t) => t.full);
    return TOPIC_ORDER.map((topic) => ({
      topic,
      terms: terms
        .filter((t) => t.topic === topic.id)
        .sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' })),
    })).filter((g) => g.terms.length);
  }, []);
  const total = groups.reduce((n, g) => n + g.terms.length, 0);
  const items = groups.map((g) => ({ id: `ff-${g.topic.id}`, label: g.topic.title }));
  const story = STORY_BY_ID.get('cc-5');
  return (
    <div className="with-toc">
      <Toc items={items} title="Topics" variant="desktop" />
      <main id="main" tabIndex={-1} className="page full-forms">
        <header className="page-head">
          <h1>Full forms</h1>
          <p className="meta num">
            {total} short names in one place, topic by topic. Tap a short name for its full meaning.
          </p>
          {story && (
            <p>
              Ratne se pehle yeh padhiye: <a href={href.story(story.id)}>{story.title}</a>
            </p>
          )}
        </header>
        <Toc items={items} title="Jump to a topic" sticky variant="mobile" />
        {groups.map((g) => (
          <section key={g.topic.id} id={`ff-${g.topic.id}`} className="forms-box anchor" aria-labelledby={`ffh-${g.topic.id}`}>
            <h2 id={`ffh-${g.topic.id}`}>{g.topic.title}</h2>
            <dl>
              {g.terms.map((t: Term) => (
                <div key={t.id}>
                  <dt>
                    <a href={href.terms(t.id)}>{t.term}</a>
                  </dt>
                  <dd>
                    <b>{t.full}</b>
                    <span className="fig-note">{firstSentence(t.meaning)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </main>
    </div>
  );
}
