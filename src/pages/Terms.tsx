import { useEffect, useMemo, useState } from 'react';
import { GLOSSARY, TOPIC_BY_ID, TOPICS } from '../data';
import { formatDate } from '../lib/dates';
import type { Term } from '../lib/glossary';
import { href } from '../lib/router';
import { IconSearch } from '../components/Icons';
import { Highlight } from '../components/Inline';
import { scrollToId, Toc } from '../components/Toc';
import { VideoList } from '../components/Videos';
import { videosFor } from '../videos';

const byTerm = (a: Term, b: Term) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' });

function TermEntry({ t, words, active }: { t: Term; words: string[]; active: boolean }) {
  const topic = TOPIC_BY_ID.get(t.topic);
  const notes = topic ? href.topic(topic.id, 'notes', t.heading ?? undefined) : null;
  return (
    <li id={`term-${t.id}`} className={active ? 'term-entry anchor active' : 'term-entry anchor'}>
      <p className="te-head">
        <b className="te-term">
          <Highlight text={t.term} terms={words} />
        </b>
        {t.full && (
          <span className="te-full">
            <Highlight text={t.full} terms={words} />
          </span>
        )}
      </p>
      {t.nameNote && <p className="te-note">{t.nameNote}</p>}
      <p className="te-meaning">
        <Highlight text={t.meaning} terms={words} />
      </p>
      {t.example && <p className="te-example">{t.example}</p>}
      <p className="te-links small">
        {notes && topic && <a href={notes}>Notes: {topic.title}</a>}
        {t.src && (
          <a href={t.src} target="_blank" rel="noopener noreferrer">
            Source
          </a>
        )}
      </p>
    </li>
  );
}

/** The search survives Back from a term's notes link (kept for this visit only). */
let lastQuery = '';

export function Terms({ term }: { term?: string }) {
  const [query, setQueryState] = useState(() => (term ? '' : lastQuery));
  const setQuery = (q: string) => {
    lastQuery = q;
    setQueryState(q);
  };
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  const groups = useMemo(() => {
    const hit = (t: Term) => {
      if (!words.length) return true;
      const hay = `${t.term} ${t.full ?? ''} ${t.nameNote ?? ''} ${t.meaning} ${t.match.join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    };
    const out = TOPICS.map((tp) => ({
      topic: tp,
      terms: GLOSSARY.entries.filter((t) => t.topic === tp.id && hit(t)).sort(byTerm),
    })).filter((g) => g.terms.length);
    const known = new Set(TOPICS.map((t) => t.id));
    const rest = GLOSSARY.entries.filter((t) => !known.has(t.topic) && hit(t)).sort(byTerm);
    return { out, rest };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    if (!term) return;
    lastQuery = '';
    requestAnimationFrame(() => scrollToId(`term-${term}`, false));
  }, [term]);

  const shown = groups.out.reduce((n, g) => n + g.terms.length, 0) + groups.rest.length;
  const items = groups.out.map((g) => ({ id: `tg-${g.topic.id}`, label: g.topic.title }));

  return (
    <div className="with-toc">
      <Toc items={items} title="Topics" variant="desktop" />
      <main id="main" tabIndex={-1} className="page terms-page">
        <header className="page-head">
          <h1>Key terms</h1>
          <p className="meta num">
            {GLOSSARY.entries.length} terms, abbreviations and scheme names with their full forms and plain meanings, grouped by
            topic. In the notes and the crash course, tap or hover a dotted term to see its card.
            {GLOSSARY.asOf && ` Checked up to ${formatDate(GLOSSARY.asOf)}.`}
          </p>
        </header>
        <VideoList videos={[...videosFor('terms'), ...videosFor('forms')]} />
        <div className="search">
          <label htmlFor="term-search" className="sr-only">
            Search key terms
          </label>
          <span className="search-icon" aria-hidden="true">
            <IconSearch />
          </span>
          <input
            id="term-search"
            type="search"
            placeholder="Search terms, e.g. repo, CET1, UDGAM"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        {words.length > 0 && (
          <p className="meta num" role="status">
            {shown ? `${shown} matching ${shown === 1 ? 'term' : 'terms'}` : 'No term matches. Try fewer letters.'}
          </p>
        )}
        <Toc items={items} title="Jump to a topic" sticky variant="mobile" />
        {groups.out.map((g) => (
          <section key={g.topic.id} id={`tg-${g.topic.id}`} className="term-group anchor" aria-labelledby={`tgh-${g.topic.id}`}>
            <h2 id={`tgh-${g.topic.id}`}>
              {g.topic.title} <span className="muted small num">({g.terms.length})</span>
            </h2>
            <ul className="term-list">
              {g.terms.map((t) => (
                <TermEntry key={t.id} t={t} words={words} active={t.id === term} />
              ))}
            </ul>
          </section>
        ))}
        {groups.rest.length > 0 && (
          <section className="term-group">
            <h2>Other terms</h2>
            <ul className="term-list">
              {groups.rest.map((t) => (
                <TermEntry key={t.id} t={t} words={words} active={t.id === term} />
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
