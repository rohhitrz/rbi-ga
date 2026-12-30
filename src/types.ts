export type McqLevel = 'core' | 'extra';

export interface Mcq {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain: string;
  src?: string;
  tag?: string;
  /** "core" = must-do (default when missing), "extra" = optional practice. */
  level: McqLevel;
  /** Theme that repeats across past papers. */
  often?: boolean;
}

export interface Source {
  title: string;
  url: string;
}

export interface Topic {
  id: string;
  title: string;
  group: string;
  asOf: string;
  blurb: string;
  keyPoints: string[];
  notes: string;
  mcqs: Mcq[];
  sources: Source[];
}

/** Per-question state: c = chosen option index (if any), r = revealed. */
export interface AnswerState {
  c?: number;
  r?: boolean;
}

export type AnswerMap = Record<string, AnswerState>;

export interface QuizItem {
  topicId: string;
  topicTitle: string;
  mcq: Mcq;
}

export type RepeatKind = 'static' | 'update';

export interface Repeat {
  theme: string;
  detail: string;
  kind: RepeatKind;
  topic: string;
  seen: string;
  rank: number;
}

export interface Patterns {
  asOf: string;
  intro: string;
  notes: string;
  repeats: Repeat[];
  sources: Source[];
}

/** Key answers and practice questions for one "Most asked" theme (matched by theme text). */
export interface PatternAnswer {
  rank: number;
  theme: string;
  facts: { text: string; src?: string }[];
  /** Ids of site questions that test the theme. */
  mcqs: string[];
  /** Questions written for the theme (ids "pat-NN-x"). */
  newMcqs: Mcq[];
}
