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

export interface AnswerStore {
  value: Persisted<AnswerMap>;
  /** Returns true if the pick was recorded (false when the question is already answered). */
  choose(id: string, option: number): boolean;
  reveal(id: string): void;
  hide(id: string): void;
  clear(ids?: string[]): void;
}

export function answerStore(key: string): AnswerStore {
  const value = persisted<AnswerMap>(key, {});
  const update = (id: string, next: AnswerState | null) => {
    const cur = { ...value.get() };
    if (next) cur[id] = next;
    else delete cur[id];
    value.set(cur);
  };
  return {
    value,
    choose(id, option) {
      const cur = value.get()[id];
      if (cur && (cur.r || typeof cur.c === 'number')) return false; // locked until "Hide answer"
      update(id, { c: option, r: true });
      return true;
    },
    reveal(id) {
      const cur = value.get()[id];
      update(id, { ...cur, r: true });
    },
    hide(id) {
      update(id, null);
    },
    clear(ids) {
      if (!ids) return value.set({});
      const cur = { ...value.get() };
      ids.forEach((id) => delete cur[id]);
      value.set(cur);
    },
  };
}

/** Progress in topic pages, crash course, marked list. */
/** Same as answerStore, but kept in memory only: every visit starts with all answers hidden. */
export function memoryAnswerStore(): AnswerStore {
  let value: AnswerMap = {};
  const listeners = new Set<Listener>();
  const box = {
    get: () => value,
    set(next: AnswerMap) {
      value = next;
      listeners.forEach((l) => l());
    },
    subscribe(l: Listener) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  const update = (id: string, next: AnswerState | null) => {
    const cur = { ...value };
    if (next) cur[id] = next;
    else delete cur[id];
    box.set(cur);
  };
  return {
    value: box,
    choose(id, option) {
      const cur = value[id];
      if (cur && (cur.r || typeof cur.c === 'number')) return false;
      update(id, { c: option, r: true });
      return true;
    },
    reveal(id) {
      update(id, { ...value[id], r: true });
    },
    hide(id) {
      update(id, null);
    },
    clear(ids) {
      if (!ids) return box.set({});
      const cur = { ...value };
      for (const id of ids) delete cur[id];
      box.set(cur);
    },
  };
}

export const mainAnswers = answerStore('answers');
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

/** Key points: "Hide key terms" toggle. */
export const clozeStore = persisted<boolean>('cloze', false);
export const practiceStore = persisted<PracticeSession | null>('practice', null);
