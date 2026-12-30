import { GROUPS, TOPIC_NUM, TOPIC_ORDER } from '../data';
import { isCore } from '../content';
import { href } from '../lib/router';
import { score } from '../lib/scoring';
import { mainAnswers, readStore, useStore } from '../lib/store';

/** All topics under their groups, numbered straight through, each with one status line. */
export function Topics() {
  const read = useStore(readStore);
  const answers = useStore(mainAnswers.value);
  const notesRead = TOPIC_ORDER.filter((t) => read[t.id]?.notes).length;

  return (
    <main id="main" tabIndex={-1} className="page topics">
      <header className="page-head">
        <h1>Topics</h1>
        <p className="meta num">
          Full notes and questions for each topic. {notesRead} of {TOPIC_ORDER.length} notes read.
        </p>
        <p className="small">
          <a href={href.summary()}>All crash course points on one page</a>
        </p>
      </header>
      {GROUPS.map((g) => (
        <section key={g.group} className="group" aria-labelledby={`g-${g.group}`}>
          <h2 className="group-title" id={`g-${g.group}`}>
            {g.group}
          </h2>
          <ul className="topic-list">
            {g.topics.map((t) => {
              const r = read[t.id] ?? {};
              const core = t.mcqs.filter(isCore);
              const s = score(core, answers);
              return (
                <li key={t.id}>
                  <a className="topic-row" href={href.tab(t.id, 'notes')}>
                    <span className="topic-title">
                      <span className="num">{TOPIC_NUM.get(t.id)}.</span> {t.title}
                    </span>
                    <span className="topic-status num">
                      <Part done={!!r.cc} label="Crash course" />
                      <Part done={!!r.notes} label="Notes" />
                      <span className={s.attempted ? 'part on' : 'part'}>
                        Questions {s.attempted}/{s.total}
                      </span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}

function Part({ done, label }: { done: boolean; label: string }) {
  return (
    <span className={done ? 'part on' : 'part'}>
      {label}
      {done ? (
        <>
          {' '}
          <span aria-hidden="true">✓</span>
          <span className="sr-only"> read</span>
        </>
      ) : (
        <span className="sr-only"> not read yet</span>
      )}
    </span>
  );
}
