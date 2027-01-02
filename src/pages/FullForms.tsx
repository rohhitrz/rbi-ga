import { useMemo, useState } from 'react';
import { IconSearch } from '../components/Icons';
import { GLOSSARY, TOPIC_ORDER } from '../data';
import type { Term } from '../lib/glossary';
import { href } from '../lib/router';
import { Toc } from '../components/Toc';
import { FORMS, STORY_BY_ID } from '../stories';

/** The first sentence of a meaning, enough to know what the thing is. */
export const firstSentence = (s: string) => /^.*?[.!?](?=\s+[A-Z₹]|$)/.exec(s)?.[0] ?? s;

/** Every full form in one place, to read in one go. Meanings and sources are on the Key terms page. */
export function FullForms() {
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const total = useMemo(() => GLOSSARY.entries.filter((t) => t.full).length, []);
  const groups = useMemo(() => {
    const terms = GLOSSARY.entries.filter((t) => {
      const hay = `${t.term} ${t.full ?? ''}`.toLowerCase();
      return !!t.full && words.every((w) => hay.includes(w));
    });
    return TOPIC_ORDER.map((topic) => ({
      topic,
      terms: terms
        .filter((t) => t.topic === topic.id)
        .sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' })),
    })).filter((g) => g.terms.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);
  const items = groups.map((g) => ({ id: `ff-${g.topic.id}`, label: g.topic.title }));
  const story = STORY_BY_ID.get('cc-5');
  return (
    <div className="with-toc">
      <Toc items={items} title="Topics" variant="desktop" />
      <main id="main" tabIndex={-1} className="page full-forms">
        <header className="page-head">
          <h1>Full forms</h1>
          <p className="meta num">
            {total} short names in one place, each taken apart word by word. Tap a name for its page in Key terms.
          </p>
          {story && (
            <p>
              Ratne se pehle yeh padhiye: <a href={href.story(story.id)}>{story.title}</a>
            </p>
          )}
        </header>
        <div className="search">
          <label htmlFor="ff-search" className="sr-only">
            Search full forms
          </label>
          <span className="search-icon" aria-hidden="true">
            <IconSearch />
          </span>
          <input id="ff-search" type="search" placeholder="Search, e.g. SLR, NPCI" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </div>
        {words.length > 0 && !groups.length && (
          <p className="meta" role="status">
            No short name matches. Try fewer letters.
          </p>
        )}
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
                    {(FORMS[t.id]?.words ?? []).map(([w, m], i) => (
                      <span key={i} className="ff-word">
                        <b>{w}:</b> {m}
                      </span>
                    ))}
                    <span className="ff-so">{FORMS[t.id]?.so ?? firstSentence(t.meaning)}</span>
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
