import { GROUPS, LOAD_BY_TOPIC, TOPIC_NUM, TOPIC_ORDER, TOTALS } from '../data';
import { formatDate } from '../lib/dates';
import { href } from '../lib/router';
import { plural } from '../lib/reading';
import { ClozeToggle, KeyPointList } from '../components/KeyPoints';
import { Toc } from '../components/Toc';
import { VideoList } from '../components/Videos';
import { videosFor } from '../videos';

/** Every topic's crash course on one page, for a last skim before the exam. */
export function Summary() {
  const items = TOPIC_ORDER.map((t) => ({ id: `kp-${t.id}`, label: t.title }));
  const skim = Math.max(5, Math.round(TOTALS.kpMin / 5) * 5);

  return (
    <div className="with-toc">
      <Toc items={items} title="Topics" variant="desktop" />
      <main id="main" tabIndex={-1} className="page summary">
        <header className="page-head">
          <h1>All crash course points on one page</h1>
          <p className="meta num">
            {TOTALS.keyPoints} points in {TOPIC_ORDER.length} topics, about {skim} min to skim. For a first read, open the{' '}
            <a href={href.tab(TOPIC_ORDER[0]?.id ?? '', 'crash')}>crash course topic by topic</a>.
          </p>
        </header>
        <VideoList videos={videosFor('crash')} />
        <ClozeToggle />
        <Toc
          items={items}
          title="Jump to a topic"
          sticky
          variant="mobile"
          showActive={(it, i) => `${i + 1} of ${items.length}: ${it.label}`}
        />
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
                    <span className="num">{TOPIC_NUM.get(t.id)}.</span> <a href={href.tab(t.id, 'crash')}>{t.title}</a>
                  </h3>
                  <p className="muted small num">
                    {plural(t.keyPoints.length, 'point')}
                    {t.asOf && `, checked up to ${formatDate(t.asOf)}`}
                  </p>
                  <KeyPointList points={t.keyPoints} />
                  <p className="sum-links small">
                    <a href={href.tab(t.id, 'notes')}>Full notes</a>
                    <a href={href.tab(t.id, 'questions')}>{plural(l.core, 'must-do question')}</a>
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
