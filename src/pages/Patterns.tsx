import { PATTERNS, TOPIC_BY_ID } from '../data';
import { formatDate } from '../lib/dates';
import { href } from '../lib/router';
import { Md } from '../components/Md';

export function Patterns() {
  const p = PATTERNS;
  if (!p) {
    return (
      <main id="main" tabIndex={-1} className="page">
        <h1>Most asked</h1>
        <p className="empty">The past-paper analysis is not ready yet.</p>
      </main>
    );
  }
  return (
    <main id="main" tabIndex={-1} className="page patterns">
      <header className="page-head">
        <h1>Most asked</h1>
        {p.intro && <p className="lead">{p.intro}</p>}
        {p.asOf && <p className="meta">Checked up to {formatDate(p.asOf)}.</p>}
      </header>
      {p.notes.trim() && (
        <section className="prose-section">
          <Md className="prose">{p.notes}</Md>
        </section>
      )}
      {p.repeats.length > 0 && (
        <section aria-labelledby="rep-h">
          <h2 id="rep-h">Themes that repeat, most asked first</h2>
          <ol className="repeat-list">
            {p.repeats.map((r, i) => {
              const t = TOPIC_BY_ID.get(r.topic);
              return (
                <li key={i}>
                  <p className="rep-theme">
                    <b>{r.theme}</b>
                  </p>
                  {r.detail && <p className="rep-detail">{r.detail}</p>}
                  <p className="rep-meta small">
                    {r.seen && <span className="muted">Seen: {r.seen}. </span>}
                    <span className="muted">{r.kind === 'update' ? 'Changes often, so check the latest figure.' : 'Static fact.'} </span>
                    {t && <a href={href.topic(t.id)}>Read: {t.title}</a>}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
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
