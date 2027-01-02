import { useEffect, useState } from 'react';

/** The three parts of a topic, shown as tabs. "keypoints" in old links means the crash course. */
export type TopicTab = 'crash' | 'notes' | 'questions';
/** Path words accepted after #/t/<id>/. */
export type TopicSection = 'crash' | 'notes' | 'mcq' | 'extra';

export type Route =
  | { name: 'home' }
  | { name: 'summary' }
  | { name: 'topics' }
  | { name: 'topic'; id: string; section?: TopicSection; heading?: string }
  | { name: 'practice' }
  | { name: 'marked' }
  | { name: 'mistakes' }
  | { name: 'patterns' }
  | { name: 'terms'; term?: string }
  | { name: 'videos' }
  | { name: 'stories' }
  | { name: 'story'; id: string }
  | { name: 'fullforms' }
  | { name: 'notfound'; path: string };

const SECTION_WORDS: Record<string, TopicSection> = {
  crash: 'crash',
  keypoints: 'crash',
  notes: 'notes',
  mcq: 'mcq',
  questions: 'mcq',
  extra: 'extra',
};

export function tabOf(section?: TopicSection): TopicTab {
  if (section === 'crash') return 'crash';
  if (section === 'mcq' || section === 'extra') return 'questions';
  return 'notes';
}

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
      // #/summary/<id> used to scroll the one-page crash course; it now opens that topic's Crash course tab.
      return parts[1] ? { name: 'topic', id: parts[1], section: 'crash' } : { name: 'summary' };
    case 'topics':
      return { name: 'topics' };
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
    case 'stories':
      return { name: 'stories' };
    case 'story':
      return parts[1] ? { name: 'story', id: parts[1] } : { name: 'stories' };
    case 'full-forms':
      return { name: 'fullforms' };
    case 'videos':
      return { name: 'videos' };
    case 't': {
      if (!parts[1]) return { name: 'topics' };
      const section = SECTION_WORDS[parts[2] ?? ''];
      return { name: 'topic', id: parts[1], section, heading: section === 'notes' ? parts[3] : undefined };
    }
    default:
      return { name: 'notfound', path };
  }
}

export const href = {
  home: () => '#/',
  summary: () => '#/summary',
  topics: () => '#/topics',
  topic: (id: string, section?: TopicSection, heading?: string) =>
    `#/t/${encodeURIComponent(id)}${section ? `/${section}` : ''}${section === 'notes' && heading ? `/${encodeURIComponent(heading)}` : ''}`,
  tab: (id: string, tab: TopicTab, heading?: string) =>
    href.topic(id, tab === 'crash' ? 'crash' : tab === 'questions' ? 'mcq' : 'notes', heading),
  practice: () => '#/practice',
  marked: () => '#/marked',
  mistakes: () => '#/mistakes',
  patterns: () => '#/patterns',
  videos: () => '#/videos',
  stories: () => '#/stories',
  story: (id: string) => `#/story/${encodeURIComponent(id)}`,
  fullForms: () => '#/full-forms',
  terms: (id?: string) => (id ? `#/terms/${encodeURIComponent(id)}` : '#/terms'),
};

/** Run on every page change, before the new page renders (e.g. hide answers shown on the old page). */
const leaveHooks = new Set<() => void>();
export function onLeavePage(fn: () => void) {
  leaveHooks.add(fn);
  return () => leaveHooks.delete(fn);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => {
      leaveHooks.forEach((f) => f());
      setRoute(parseHash(window.location.hash));
    };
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
