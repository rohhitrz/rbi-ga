import { useSyncExternalStore } from 'react';
import { storage } from './storage';
import { istToday } from './dates';
import { recordResult, type MistakeMap } from './mistakes';
import type { TimerState } from './timer';
import type { AnswerMap, AnswerState } from '../types';

type Listener = () => void;

/** A tiny observable value persisted under one storage key. */
export function persisted<T>(key: string, initial: T) {
  let value: T = storage.get<T>(key, initial);
  const listeners = new Set<Listener>();
  return {
    get: () => value,
    set(next: T) {
      value = next;
      storage.set(key, next);
      listeners.forEach((l) => l());
    },
    subscribe(l: Listener) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export type Persisted<T> = ReturnType<typeof persisted<T>>;

export function useStore<T>(s: Persisted<T>): T {
  return useSyncExternalStore(s.subscribe, s.get, s.get);
}

/** An observable value kept in memory only (gone on reload). */
export function memory<T>(initial: T) {
  let value = initial;
  const listeners = new Set<Listener>();
  return {
    get: () => value,
    set(next: T) {
      value = next;
      listeners.forEach((l) => l());
    },
    subscribe(l: Listener) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export interface AnswerStore {
  /** Results: the last pick per question (c) or that its answer was shown (r). Used for scores and progress. */
  value: Persisted<AnswerMap>;
  /** What is shown on screen now. For topic questions and Marked this is memory only, so every
   * visit starts with all answers hidden while the results above are kept. */
  shown: Persisted<AnswerMap>;
  /** Returns true if the pick was recorded (false while the answer is showing). */
  choose(id: string, option: number): boolean;
  reveal(id: string): void;
  /** Hide the answer. Where "shown" is kept apart from results, the result stays. */
  hide(id: string): void;
  /** Hide every answer on screen, keeping results. */
  hideAll(): void;
  /** Clear results (and what is shown). */
  clear(ids?: string[]): void;
}

const isOpen = (a?: AnswerState) => !!a && (!!a.r || typeof a.c === 'number');

function makeAnswerStore(value: Persisted<AnswerMap>, separateShown: boolean): AnswerStore {
  const shown = separateShown ? memory<AnswerMap>({}) : value;
  const put = (box: Persisted<AnswerMap>, id: string, next: AnswerState | null) => {
    const cur = { ...box.get() };
    if (next) cur[id] = next;
    else delete cur[id];
    box.set(cur);
  };
  const drop = (box: Persisted<AnswerMap>, ids?: string[]) => {
    if (!ids) return box.set({});
    const cur = { ...box.get() };
    for (const id of ids) delete cur[id];
    box.set(cur);
  };
  return {
    value,
    shown,
    choose(id, option) {
      if (isOpen(shown.get()[id])) return false; // locked until "Hide answer"
      const next = { c: option, r: true };
      put(shown, id, next);
      if (separateShown) put(value, id, next); // the newest pick replaces the old result
      return true;
    },
    reveal(id) {
      put(shown, id, { ...shown.get()[id], r: true });
      if (separateShown && !value.get()[id]) put(value, id, { r: true });
    },
    hide(id) {
      put(shown, id, null);
    },
    hideAll() {
      if (separateShown) shown.set({});
      else value.set({});
    },
    clear(ids) {
      drop(value, ids);
      if (separateShown) drop(shown, ids);
    },
  };
}

/** Answers saved under one storage key and shown until hidden (practice sets, the mistakes deck).
 * With `keepShown: false`, results are saved but nothing shows after a reload or a new visit. */
export function answerStore(key: string, opts: { keepShown?: boolean } = {}): AnswerStore {
  return makeAnswerStore(persisted<AnswerMap>(key, {}), opts.keepShown === false);
}

/** Kept in memory only: every visit starts with all answers hidden and nothing is saved. */
export function memoryAnswerStore(): AnswerStore {
  return makeAnswerStore(memory<AnswerMap>({}), false);
}

/** Topic questions and Marked: results saved, answers hidden again on every visit. */
export const mainAnswers = answerStore('answers', { keepShown: false });
/** Separate answers for the current mixed-practice session (starts fresh each session). */
export const practiceAnswers = answerStore('practice-answers');
/** Answers inside the "Revise my mistakes" deck (cleared on each visit). */
export const deckAnswers = answerStore('deck-answers');

/** Wrong picks, kept until answered right on 2 different days. */
export const mistakesStore = persisted<MistakeMap>('mistakes', {});

/** Record a pick in the mistakes deck. Call only when the pick was accepted. */
export function recordPick(id: string, correct: boolean, now: Date = new Date()) {
  const cur = mistakesStore.get();
  const next = recordResult(cur, id, correct, istToday(now));
  if (next !== cur) mistakesStore.set(next);
}

export const markedStore = persisted<string[]>('marked', []);
export function toggleMarked(id: string) {
  const cur = markedStore.get();
  markedStore.set(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
}

export type ThemeChoice = 'system' | 'light' | 'dark';
export const themeStore = persisted<ThemeChoice>('theme', 'system');

export type ViewMode = 'single' | 'list';
const defaultView: ViewMode =
  typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(min-width: 900px)').matches ? 'list' : 'single';
export const viewStore = persisted<ViewMode>('view', defaultView);

/** Per-topic shuffle seed (null = original order). */
export const shuffleStore = persisted<Record<string, number>>('shuffle', {});
/** Per-quiz current position, so coming back resumes where you were. */
export const positionStore = persisted<Record<string, number>>('pos', {});

export interface PracticeSession {
  ids: string[];
  startedAt: string;
  label: string;
  finished?: boolean;
  /** Present when the exam-pace timer is on. */
  timer?: TimerState;
  /** True when the time ran out before "Finish". */
  timedOut?: boolean;
}

export interface PracticePrefs {
  size: number;
  extra: boolean;
  timer: boolean;
  /** Topic ids left out (so new topics are in by default). */
  off: string[];
}
export const practicePrefs = persisted<PracticePrefs>('practice-prefs', { size: 25, extra: false, timer: false, off: [] });

/** Crash course self-test, "Test myself: hide the bold words". Off on each visit. */
export const clozeStore = memory<boolean>(false);

/** Reading ticks per topic: crash course read (cc), notes read (notes). */
export type ReadMap = Record<string, { cc?: boolean; notes?: boolean }>;
export const readStore = persisted<ReadMap>('read', {});
export function markRead(topicId: string, part: 'cc' | 'notes') {
  const cur = readStore.get();
  if (cur[topicId]?.[part]) return;
  readStore.set({ ...cur, [topicId]: { ...cur[topicId], [part]: true } });
}
/** "Start again" on the crash course: clears crash course ticks only. */
export function restartCrashCourse() {
  const next: ReadMap = {};
  for (const [id, r] of Object.entries(readStore.get())) if (r.notes) next[id] = { notes: true };
  readStore.set(next);
}

/** Videos watched to the end. */
export const watchedStore = persisted<string[]>('watched', []);
export function markWatched(id: string) {
  const cur = watchedStore.get();
  if (!cur.includes(id)) watchedStore.set([...cur, id]);
}

/** Stories read to the end. */
export const storiesReadStore = persisted<string[]>('stories', []);
export function markStoryRead(id: string) {
  const cur = storiesReadStore.get();
  if (!cur.includes(id)) storiesReadStore.set([...cur, id]);
}

/** The last place read, for the Continue card. A heading slug, not pixels, so it survives content changes. */
export interface LastPlace {
  topic: string;
  tab: 'crash' | 'notes' | 'questions';
  heading?: string;
}
export const lastPlaceStore = persisted<LastPlace | null>('last', null);
export function setLastPlace(p: LastPlace) {
  const cur = lastPlaceStore.get();
  if (cur && cur.topic === p.topic && cur.tab === p.tab && cur.heading === p.heading) return;
  lastPlaceStore.set(p);
}
export const practiceStore = persisted<PracticeSession | null>('practice', null);
