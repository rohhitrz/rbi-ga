import { useMemo } from 'react';
import { TOPIC_BY_ID, TOPIC_NUM } from '../data';
import { href } from '../lib/router';
import { plural } from '../lib/reading';
import { useStore, watchedStore } from '../lib/store';
import { VideoList } from '../components/Videos';
import { VIDEOS, videoMinutes, type Video } from '../videos';

/** Every video in watching order: crash course, key terms, topics 1 to 14, full forms, most asked. */
export function Videos() {
  const watched = useStore(watchedStore);
  const done = VIDEOS.filter((v) => watched.includes(v.id)).length;
  const groups = useMemo(() => {
    const m = new Map<string, Video[]>();
    for (const v of VIDEOS) m.set(v.for, [...(m.get(v.for) ?? []), v]);
    return [...m];
  }, []);
  return (
    <main id="main" tabIndex={-1} className="page videos-page">
      <header className="page-head">
        <h1>Videos</h1>
        <p className="meta num">
          {plural(VIDEOS.length, 'video')} in Hinglish, about {videoMinutes(VIDEOS)} min in all. Watch them in this order.
          {done > 0 && ` ${done} watched.`}
        </p>
      </header>
      {groups.map(([f, vs]) => {
        const t = TOPIC_BY_ID.get(f);
        const link = f === 'crash' ? href.summary() : f === 'terms' || f === 'forms' ? href.terms() : f === 'asked' ? href.patterns() : href.tab(f, 'crash');
        const name = f === 'crash' ? 'Crash course: the whole story' : f === 'terms' ? 'Key terms, from zero' : f === 'forms' ? 'Full forms, with meaning' : f === 'asked' ? 'Most asked questions' : `Topic ${TOPIC_NUM.get(f)}: ${t?.title ?? f}`;
        const go = f === 'crash' ? 'All crash course points' : f === 'terms' || f === 'forms' ? 'All key terms' : f === 'asked' ? 'All most asked themes' : 'Crash course points';
        return (
          <section key={f} className="video-group" aria-labelledby={`vg-${f}`}>
            <h2 className="group-title" id={`vg-${f}`}>
              {name}
            </h2>
            <VideoList videos={vs} />
            <p className="small">
              <a href={link}>{go}</a>
            </p>
          </section>
        );
      })}
      <p className="muted small">The voice is AI-made. Figures are up to the date shown at the start of each video.</p>
    </main>
  );
}
