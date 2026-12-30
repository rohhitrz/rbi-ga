import { buildTopics, groupTopics, isCore, maxAsOf, normalisePatternAnswers, normalisePatterns, unwrapModule } from './content';
import { buildMatcher, normaliseGlossary, type Glossary } from './lib/glossary';
import { countWords, readingMinutes } from './lib/reading';
import type { PatternAnswer, Patterns, QuizItem, Repeat, Topic } from './types';

// Every JSON file directly in ./content is a topic (the glob is not recursive, so content/meta/* is excluded).
const modules = import.meta.glob('../content/*.json', { eager: true });
// Optional "Most asked" data from past papers.
const metaModules = import.meta.glob('../content/meta/patterns.json', { eager: true });
// Optional key answers and practice questions for those themes.
const answerModules = import.meta.glob('../content/meta/pattern-answers.json', { eager: true });

export const TOPICS: Topic[] = buildTopics(modules);
export const GROUPS = groupTopics(TOPICS);
export const CONTENT_AS_OF = maxAsOf(TOPICS);
export const TOPIC_BY_ID = new Map(TOPICS.map((t) => [t.id, t]));
/** Topics in reading order (by group, as listed), numbered 1 to N straight through. */
export const TOPIC_ORDER: Topic[] = GROUPS.flatMap((g) => g.topics);
export const TOPIC_NUM = new Map(TOPIC_ORDER.map((t, i) => [t.id, i + 1]));
export const nextTopic = (id: string): Topic | undefined => TOPIC_ORDER[TOPIC_NUM.get(id) ?? TOPIC_ORDER.length];

export const PATTERNS: Patterns | null = (() => {
  const first = Object.values(metaModules)[0];
  return first === undefined ? null : normalisePatterns(unwrapModule(first));
})();

/** Repeated themes per topic id, in rank order. */
export const REPEATS_BY_TOPIC: Map<string, Repeat[]> = (() => {
  const m = new Map<string, Repeat[]>();
  for (const r of PATTERNS?.repeats ?? []) {
    if (!r.topic) continue;
    if (!m.has(r.topic)) m.set(r.topic, []);
    m.get(r.topic)!.push(r);
  }
  return m;
})();

export const ALL_ITEMS: QuizItem[] = TOPICS.flatMap((t) =>
  t.mcqs.map((mcq) => ({ topicId: t.id, topicTitle: t.title, mcq })),
);

/** Key answers per "Most asked" theme (by theme text). Linked ids that no longer exist are dropped. */
export const ANSWERS_BY_THEME: Map<string, PatternAnswer> = (() => {
  const first = Object.values(answerModules)[0];
  const list = first === undefined ? [] : normalisePatternAnswers(unwrapModule(first));
  const ids = new Set(ALL_ITEMS.map((i) => i.mcq.id));
  return new Map(list.map((a) => [a.theme, { ...a, mcqs: a.mcqs.filter((id) => ids.has(id)) }]));
})();

/** Questions written for the Most asked page. They sit outside the topics' practice pools, but can be
 * marked or land in My mistakes, so they are findable by id; each points to its theme's topic. */
export const PATTERN_ITEMS: QuizItem[] = (() => {
  const out: QuizItem[] = [];
  for (const r of PATTERNS?.repeats ?? []) {
    const a = ANSWERS_BY_THEME.get(r.theme);
    const t = TOPIC_BY_ID.get(r.topic);
    for (const mcq of a?.newMcqs ?? []) out.push({ topicId: t?.id ?? '', topicTitle: t?.title ?? 'Most asked', mcq });
  }
  return out;
})();

export const ITEM_BY_ID = new Map([...ALL_ITEMS, ...PATTERN_ITEMS].map((i) => [i.mcq.id, i]));

export interface TopicLoad {
  notesWords: number;
  notesMin: number;
  kpWords: number;
  kpMin: number;
  core: number;
  extra: number;
}

export function topicLoad(t: Topic): TopicLoad {
  const notesWords = countWords(t.notes);
  const kpWords = t.keyPoints.reduce((n, k) => n + countWords(k), 0);
  const core = t.mcqs.filter(isCore).length;
  return {
    notesWords,
    notesMin: readingMinutes(notesWords),
    kpWords,
    kpMin: readingMinutes(kpWords),
    core,
    extra: t.mcqs.length - core,
  };
}

export const LOAD_BY_TOPIC = new Map(TOPICS.map((t) => [t.id, topicLoad(t)]));

export const TOTALS = (() => {
  let notesWords = 0;
  let kpWords = 0;
  let core = 0;
  let extra = 0;
  for (const l of LOAD_BY_TOPIC.values()) {
    notesWords += l.notesWords;
    kpWords += l.kpWords;
    core += l.core;
    extra += l.extra;
  }
  return {
    notesWords,
    kpWords,
    notesMin: readingMinutes(notesWords),
    kpMin: readingMinutes(kpWords),
    core,
    extra,
    keyPoints: TOPICS.reduce((n, t) => n + t.keyPoints.length, 0),
  };
})();

// Key terms (glossary) for the Key terms page and the tap cards in notes and the crash course.
const glossaryModules = import.meta.glob('../content/meta/glossary.json', { eager: true });
export const GLOSSARY: Glossary = (() => {
  const first = Object.values(glossaryModules)[0];
  return normaliseGlossary(first === undefined ? null : unwrapModule(first));
})();
export const TERM_BY_ID = new Map(GLOSSARY.entries.map((t) => [t.id, t]));
export const TERM_MATCHER = buildMatcher(GLOSSARY);
