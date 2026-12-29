import { useEffect } from 'react';
import { GROUPS, LOAD_BY_TOPIC, TOPICS, TOTALS } from '../data';
import { formatDate } from '../lib/dates';
import { href } from '../lib/router';
import { formatMinutes, plural } from '../lib/reading';
import { ClozeToggle, KeyPointList } from '../components/KeyPoints';
import { scrollToId, Toc } from '../components/Toc';

export function Summary({ topic }: { topic?: string }) {
  useEffect(() => {
    if (topic) requestAnimationFrame(() => scrollToId(`kp-${topic}`, false));
  }, [topic]);

  const items = TOPICS.map((t) => ({ id: `kp-${t.id}`, label: t.title, hash: href.summary(t.id) }));

  return (
    <div className="with-toc">
      <Toc items={items} title="Topics" variant="desktop" />
      <main id="main" tabIndex={-1} className="page summary">
        <header className="page-head">
          <h1>Crash course</h1>
          <p className="meta num">
            {TOTALS.keyPoints} key points across {TOPICS.length} topics, about {formatMinutes(TOTALS.kpMin)} to read. Read top to
            bottom, then practise each topic&rsquo;s must-do questions.
          </p>
          <ClozeToggle />
        </header>
        <Toc items={items} title="Jump to a topic" sticky variant="mobile" />
        {GROUPS.map((g) => (
          <section key={g.group} className="sum-group" aria-labelledby={`sg-${g.group}`}>
            <h2 className="group-title" id={`sg-${g.group}`}>
              {g.group}
            </h2>
            {g.topics.map((t) => {
              const l = LOAD_BY_TOPIC.get(t.id)!;
              return (
                <section key={t.id} id={`kp-${t.id}`} className="sum-topic anchor">
                  <h3>
                    <a href={href.topic(t.id)}>{t.title}</a>
                  </h3>
                  <p className="muted small num">
                    {formatMinutes(l.kpMin)} read{t.asOf && `, checked up to ${formatDate(t.asOf)}`}
                  </p>
                  <KeyPointList points={t.keyPoints} />
                  <p className="sum-links small">
                    <a href={href.topic(t.id, 'notes')}>Full notes</a>
                    <a href={href.topic(t.id, 'mcq')}>{plural(l.core, 'must-do question')}</a>
                  </p>
                </section>
              );
            })}
          </section>
        ))}
      </main>
    </div>
  );
}
