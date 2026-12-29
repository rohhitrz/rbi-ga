import { useEffect, type MouseEvent } from 'react';
import { TOPIC_BY_ID } from './data';
import { href, useRoute, type Route } from './lib/router';
import { TopBar } from './components/TopBar';
import { Home } from './pages/Home';
import { Summary } from './pages/Summary';
import { TopicPage } from './pages/TopicPage';
import { Practice } from './pages/Practice';
import { Marked } from './pages/Marked';
import { Mistakes } from './pages/Mistakes';
import { Patterns } from './pages/Patterns';

function titleFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return 'RBI Grade A GA';
    case 'summary':
      return 'Crash course';
    case 'topic':
      return TOPIC_BY_ID.get(route.id)?.title ?? 'Topic';
    case 'practice':
      return 'Mixed practice';
    case 'marked':
      return 'Marked questions';
    case 'mistakes':
      return 'Revise my mistakes';
    case 'patterns':
      return 'Most asked';
    default:
      return 'Not found';
  }
}

function routeKey(r: Route): string {
  if (r.name === 'topic') return `topic/${r.id}/${r.section ?? ''}/${r.heading ?? ''}`;
  return r.name;
}

export function App() {
  const route = useRoute();
  const key = routeKey(route);
  const title = titleFor(route);

  useEffect(() => {
    const deepLink = (route.name === 'topic' && (route.section || route.heading)) || (route.name === 'summary' && route.topic);
    if (!deepLink) window.scrollTo(0, 0);
    document.title = route.name === 'home' ? 'RBI Grade A General Awareness' : `${title}, RBI GA revision`;
  }, [key]);

  let page;
  switch (route.name) {
    case 'home':
      page = <Home />;
      break;
    case 'summary':
      page = <Summary topic={route.topic} />;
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
    default:
      page = <NotFound />;
  }

  return (
    <>
      <a className="skip-link" href="#main" onClick={skipToMain}>
        Skip to content
      </a>
      <TopBar title={title} isHome={route.name === 'home'} />
      <div className="shell">{page}</div>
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
