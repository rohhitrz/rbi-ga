import { LOAD_BY_TOPIC, TOPIC_BY_ID } from '../data';
import { StoryPart } from '../components/StoryBlocks';
import { formatDate } from '../lib/dates';
import { formatMinutes, plural } from '../lib/reading';
import { href } from '../lib/router';
import { STORY_SETS, type Story as StoryData } from '../lib/story';
import { markStoryRead, storiesReadStore, useStore } from '../lib/store';
import { SET_TITLE, STORIES, storiesMinutes, storyMinutes } from '../stories';

/** All stories in reading order. */
export function Stories() {
  const read = useStore(storiesReadStore);
  const done = STORIES.filter((s) => read.includes(s.id)).length;
  return (
    <main id="main" tabIndex={-1} className="page stories-page">
      <header className="page-head">
        <h1>Stories</h1>
        <p className="meta num">
          {STORIES.length} {STORIES.length === 1 ? 'story' : 'stories'}, about {formatMinutes(storiesMinutes(STORIES))} in all. Ek kahani, ek baithak.
          {done > 0 && ` ${done} read.`}
        </p>
      </header>
      <ReadingOrder />
      {STORY_SETS.map((set) => {
        const list = STORIES.filter((s) => s.set === set);
        if (!list.length) return null;
        return (
          <section key={set} aria-labelledby={`set-${set}`}>
            <h2 className="group-title" id={`set-${set}`}>
              {SET_TITLE[set]}
            </h2>
            <ol className="story-list">
              {list.map((s) => (
                <li key={s.id}>
                  <a className="card" href={href.story(s.id)}>
                    <span className="card-title">{s.title}</span>
                    <span className="card-sub">{s.sub}</span>
                    <span className="card-status num">
                      {set === 'topic' && `${TOPIC_BY_ID.get(s.topic)?.title}, `}
                      {formatMinutes(storyMinutes(s))}
                      {read.includes(s.id) && ', read ✓'}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </main>
  );
}

/** How to use the site, in one line of three steps. */
export function ReadingOrder() {
  return (
    <ol className="read-order">
      <li>Kahani padhiye</li>
      <li>End ke 5-7 fact yaad kijiye</li>
      <li>Sawaal kijiye</li>
    </ol>
  );
}

export function Story({ story }: { story: StoryData }) {
  const i = STORIES.indexOf(story);
  const next = STORIES[i + 1];
  const core = LOAD_BY_TOPIC.get(story.topic)?.core ?? 0;
  const topic = TOPIC_BY_ID.get(story.topic);
  return (
    <main id="main" tabIndex={-1} className="page story">
      <header className="page-head">
        <h1>{story.title}</h1>
        <p className="story-sub">{story.sub}</p>
        <p className="meta num">
          {formatMinutes(storyMinutes(story))} read. Checked up to {formatDate(story.asOf)}.
        </p>
      </header>
      {story.parts.map((p, k) => (
        <StoryPart key={k} part={p} />
      ))}
      <div className="next-row story-next">
        {core > 0 && topic && (
          <a className="btn btn-primary btn-lg" href={href.tab(story.topic, 'questions')} onClick={() => markStoryRead(story.id)}>
            Ab sawaal kijiye: {plural(core, 'must-do question')}
          </a>
        )}
        <a className="btn btn-lg" href={next ? href.story(next.id) : href.stories()} onClick={() => markStoryRead(story.id)}>
          {next ? `Agli kahani: ${next.title}` : 'Sab kahaniyan'}
        </a>
        <p className="quiet-links">
          <a href={href.stories()}>All stories</a>
          <a href={href.fullForms()}>All full forms</a>
          {topic && <a href={href.tab(story.topic, 'notes')}>Full notes: {topic.title}</a>}
        </p>
      </div>
    </main>
  );
}
