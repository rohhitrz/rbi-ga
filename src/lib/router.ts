import { useEffect, useState } from 'react';

export type TopicSection = 'keypoints' | 'notes' | 'mcq' | 'extra';

export type Route =
  | { name: 'home' }
  | { name: 'summary'; topic?: string }
  | { name: 'topic'; id: string; section?: TopicSection; heading?: string }
  | { name: 'practice' }
  | { name: 'marked' }
  | { name: 'mistakes' }
  | { name: 'patterns' }
  | { name: 'terms'; term?: string }
  | { name: 'notfound'; path: string };

const SECTIONS: TopicSection[] = ['keypoints', 'notes', 'mcq', 'extra'];

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/^\/+/, '').replace(/\/+$/, '');
  const parts = path.split('/').filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  if (parts.length === 0) return { name: 'home' };
  switch (parts[0]) {
    case 'summary':
      return { name: 'summary', topic: parts[1] };
    case 'practice':
      return { name: 'practice' };
    case 'marked':
      return { name: 'marked' };
    case 'mistakes':
      return { name: 'mistakes' };
    case 'patterns':
      return { name: 'patterns' };
    case 'terms':
      return { name: 'terms', term: parts[1] };
    case 't': {
      if (!parts[1]) return { name: 'home' };
      const section = SECTIONS.includes(parts[2] as TopicSection) ? (parts[2] as TopicSection) : undefined;
      return { name: 'topic', id: parts[1], section, heading: section === 'notes' ? parts[3] : undefined };
    }
    default:
      return { name: 'notfound', path };
  }
}

export const href = {
  home: () => '#/',
  summary: (topic?: string) => (topic ? `#/summary/${encodeURIComponent(topic)}` : '#/summary'),
  topic: (id: string, section?: TopicSection, heading?: string) =>
    `#/t/${encodeURIComponent(id)}${section ? `/${section}` : ''}${section === 'notes' && heading ? `/${encodeURIComponent(heading)}` : ''}`,
  practice: () => '#/practice',
  marked: () => '#/marked',
  mistakes: () => '#/mistakes',
  patterns: () => '#/patterns',
  terms: (id?: string) => (id ? `#/terms/${encodeURIComponent(id)}` : '#/terms'),
};

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Replace the hash without adding a history entry and without a hashchange event. */
export function setHashQuietly(h: string) {
  window.history.replaceState(null, '', window.location.pathname + window.location.search + h);
}

/** Replace the hash without adding a history entry. */
export function replaceHash(h: string) {
  setHashQuietly(h);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
