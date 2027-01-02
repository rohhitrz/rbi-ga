import { useEffect, type MouseEvent } from 'react';
import { TERM_BY_ID, TOPIC_BY_ID } from './data';
import { href, onLeavePage, useRoute, type Route } from './lib/router';
import { TopBar } from './components/TopBar';
import { Home } from './pages/Home';
import { Summary } from './pages/Summary';
import { TopicPage } from './pages/TopicPage';
import { Practice } from './pages/Practice';
import { Marked } from './pages/Marked';
import { Mistakes } from './pages/Mistakes';
import { Patterns } from './pages/Patterns';
import { Terms } from './pages/Terms';
import { Topics } from './pages/Topics';
import { Videos } from './pages/Videos';
import { Stories, Story } from './pages/Stories';
import { FullForms } from './pages/FullForms';
import { STORY_BY_ID } from './stories';
import { TopicPicker } from './components/TopicNav';
import { clozeStore, mainAnswers } from './lib/store';
import { TermCard } from './components/Terms';
import { initScrollRestore, takeRestore } from './lib/scrollRestore';

initScrollRestore();
// Every new page starts with the answers hidden and the crash course self-test off.
onLeavePage(() => {
  mainAnswers.hideAll();
  clozeStore.set(false);
});

function titleFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return 'RBI Grade A GA';
    case 'summary':
      return 'Crash course on one page';
    case 'topics':
      return 'Topics';
    case 'topic':
      return TOPIC_BY_ID.get(route.id)?.title ?? 'Topic';
    case 'practice':
      return 'Practice';
    case 'marked':
      return 'Marked questions';
    case 'mistakes':
      return 'Revise my mistakes';
    case 'patterns':
      return 'Most asked';
    case 'terms':
      return 'Key terms';
    case 'videos':
      return 'Videos';
    case 'stories':
      return 'Stories';
    case 'story':
      return STORY_BY_ID.get(route.id)?.title ?? 'Story';
    case 'fullforms':
      return 'Full forms';
    default:
      return 'Not found';
  }
}

function routeKey(r: Route): string {
  if (r.name === 'topic') return `topic/${r.id}/${r.section ?? ''}/${r.heading ?? ''}`;
  if (r.name === 'terms') return `terms/${r.term ?? ''}`;
  if (r.name === 'story') return `story/${r.id}`;
  return r.name;
}

export function App() {
  const route = useRoute();
  const key = routeKey(route);
  const title = titleFor(route);

  useEffect(() => {
    const deepLink = (route.name === 'topic' && !!route.heading) || (route.name === 'terms' && !!route.term && TERM_BY_ID.has(route.term));
    const back = takeRestore();
    if (back !== null) {
      // Back to a page we left: return to the same spot, after any deep-link scroll has run.
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, back)));
    } else if (!deepLink) window.scrollTo(0, 0);
    document.title = route.name === 'home' ? 'RBI Grade A General Awareness' : `${title}, RBI GA revision`;
  }, [key]);

  let page;
  switch (route.name) {
    case 'home':
      page = <Home />;
      break;
    case 'summary':
      page = <Summary />;
      break;
    case 'topics':
      page = <Topics />;
      break;
    case 'topic': {
      const t = TOPIC_BY_ID.get(route.id);
      page = t ? <TopicPage key={t.id} topic={t} section={route.section} heading={route.heading} /> : <NotFound />;
      break;
    }
    case 'practice':
      page = <Practice />;
      break;
    case 'marked':
      page = <Marked />;
      break;
    case 'mistakes':
      page = <Mistakes />;
      break;
    case 'patterns':
      page = <Patterns />;
      break;
    case 'terms':
      page = <Terms term={route.term} />;
      break;
    case 'videos':
      page = <Videos />;
      break;
    case 'stories':
      page = <Stories />;
      break;
    case 'story': {
      const s = STORY_BY_ID.get(route.id);
      page = s ? <Story key={s.id} story={s} /> : <NotFound />;
      break;
    }
    case 'fullforms':
      page = <FullForms />;
      break;
    default:
      page = <NotFound />;
  }

  return (
    <>
      <a className="skip-link" href="#main" onClick={skipToMain}>
        Skip to content
      </a>
      <TopBar
        title={title}
        isHome={route.name === 'home'}
        slot={route.name === 'topic' && TOPIC_BY_ID.has(route.id) ? <TopicPicker id={route.id} title={title} /> : undefined}
      />
      <div className="shell">{page}</div>
      <TermCard />
    </>
  );
}

function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="page">
      <h1>Page not found</h1>
      <p>
        <a href={href.home()}>Go to the home page</a>
      </p>
    </main>
  );
}

/** Hash routing owns the URL hash, so move focus to <main> instead of navigating to #main. */
function skipToMain(e: MouseEvent<HTMLAnchorElement>) {
  e.preventDefault();
  const el = document.getElementById('main');
  if (el) {
    el.focus();
    el.scrollIntoView({ block: 'start' });
  }
}
