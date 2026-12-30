import type { Mcq, Patterns, Repeat, Topic, PatternAnswer } from './types';

export const GROUP_ORDER = ['RBI & Banking', 'Economy & Finance', 'Current Affairs', 'Static GK'];

export const TOPIC_ORDER = [
  'rbi-basics',
  'monetary-policy',
  'banking-regulation',
  'payments',
  'rbi-in-news',
  'banking-news',
  'markets-regulators',
  'economy-data',
  'budget-schemes',
  'reports-indices',
  'intl-orgs',
  'ca-people-awards',
  'ca-sports-sci-defence',
  'static-gk',
];

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

function normaliseMcq(raw: unknown, topicId: string, i: number): Mcq | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const options = Array.isArray(m.options) ? m.options.map((o) => str(o)) : [];
  const answer = typeof m.answer === 'number' ? m.answer : -1;
  const q = str(m.q).trim();
  if (!q || options.length < 2 || answer < 0 || answer >= options.length || !Number.isInteger(answer)) return null;
  return {
    id: str(m.id).trim() || `${topicId}-${String(i + 1).padStart(3, '0')}`,
    q,
    options,
    answer,
    explain: str(m.explain),
    src: str(m.src) || undefined,
    tag: str(m.tag) || undefined,
    level: m.level === 'extra' ? 'extra' : 'core',
    often: m.often === true ? true : undefined,
  };
}

/** Turn one parsed JSON file into a Topic, dropping anything unusable. Returns null if hopeless. */
export function normaliseTopic(raw: unknown, fileKey = ''): Topic | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const t = raw as Record<string, unknown>;
  const fromFile = fileKey.replace(/^.*\//, '').replace(/\.json$/, '');
  const id = str(t.id).trim() || fromFile;
  if (!id) return null;
  const mcqs = (Array.isArray(t.mcqs) ? t.mcqs : [])
    .map((m, i) => normaliseMcq(m, id, i))
    .filter((m): m is Mcq => m !== null);
  return {
    id,
    title: str(t.title).trim() || id,
    group: str(t.group).trim() || 'Other',
    asOf: str(t.asOf).trim(),
    blurb: str(t.blurb),
    keyPoints: (Array.isArray(t.keyPoints) ? t.keyPoints : []).map((k) => str(k)).filter((k) => k.trim()),
    notes: str(t.notes),
    mcqs,
    sources: (Array.isArray(t.sources) ? t.sources : [])
      .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
      .map((s) => ({ title: str(s.title) || str(s.url), url: str(s.url) }))
      .filter((s) => /^https?:\/\//.test(s.url)),
  };
}

export function groupRank(group: string): number {
  const i = GROUP_ORDER.indexOf(group);
  return i === -1 ? GROUP_ORDER.length : i;
}

export function sortTopics(topics: Topic[]): Topic[] {
  const rank = (id: string) => {
    const i = TOPIC_ORDER.indexOf(id);
    return i === -1 ? TOPIC_ORDER.length : i;
  };
  return topics.slice().sort(
    (a, b) =>
      groupRank(a.group) - groupRank(b.group) ||
      a.group.localeCompare(b.group) ||
      rank(a.id) - rank(b.id) ||
      a.title.localeCompare(b.title),
  );
}

export function buildTopics(modules: Record<string, unknown>): Topic[] {
  const seen = new Set<string>();
  const seenMcq = new Set<string>();
  const out: Topic[] = [];
  for (const [key, mod] of Object.entries(modules)) {
    const t = normaliseTopic(unwrapModule(mod), key);
    if (!t || seen.has(t.id)) continue;
    seen.add(t.id);
    // MCQ ids must be unique across the site because progress is stored by id.
    t.mcqs = t.mcqs.filter((m) => (seenMcq.has(m.id) ? false : (seenMcq.add(m.id), true)));
    out.push(t);
  }
  return sortTopics(out);
}

export interface GroupBlock {
  group: string;
  topics: Topic[];
}

export function groupTopics(topics: Topic[]): GroupBlock[] {
  const blocks: GroupBlock[] = [];
  for (const t of topics) {
    let b = blocks.find((x) => x.group === t.group);
    if (!b) blocks.push((b = { group: t.group, topics: [] }));
    b.topics.push(t);
  }
  return blocks;
}

export function maxAsOf(topics: Topic[]): string {
  return topics.reduce((m, t) => (/^\d{4}-\d{2}-\d{2}$/.test(t.asOf) && t.asOf > m ? t.asOf : m), '');
}

export const isCore = (m: Pick<Mcq, 'level'>) => m.level !== 'extra';

/** Turn content/meta/patterns.json into Patterns, dropping unusable rows. Null if hopeless. */
export function normalisePatterns(raw: unknown): Patterns | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Record<string, unknown>;
  const repeats: Repeat[] = (Array.isArray(p.repeats) ? p.repeats : [])
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map((r, i) => ({
      theme: str(r.theme).trim(),
      detail: str(r.detail).trim(),
      kind: r.kind === 'update' ? ('update' as const) : ('static' as const),
      topic: str(r.topic).trim(),
      seen: typeof r.seen === 'number' ? String(r.seen) : str(r.seen).trim(),
      rank: typeof r.rank === 'number' && Number.isFinite(r.rank) ? r.rank : 1000 + i,
    }))
    .filter((r) => r.theme)
    .sort((a, b) => a.rank - b.rank);
  const intro = str(p.intro);
  const notes = str(p.notes);
  if (!repeats.length && !notes.trim() && !intro.trim()) return null;
  return {
    asOf: str(p.asOf).trim(),
    intro,
    notes,
    repeats,
    sources: (Array.isArray(p.sources) ? p.sources : [])
      .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
      .map((s) => ({ title: str(s.title) || str(s.url), url: str(s.url) }))
      .filter((s) => /^https?:\/\//.test(s.url)),
  };
}

/** Answers for the "Most asked" themes. Bad entries are dropped, never fatal. */
export function normalisePatternAnswers(raw: unknown): PatternAnswer[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const themes = (raw as Record<string, unknown>).themes;
  if (!Array.isArray(themes)) return [];
  const https = (v: unknown) => (typeof v === 'string' && /^https:\/\//.test(v) ? v : undefined);
  return themes
    .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
    .map((t) => ({
      rank: typeof t.rank === 'number' ? t.rank : 0,
      theme: str(t.theme).trim(),
      facts: (Array.isArray(t.facts) ? t.facts : [])
        .filter((f): f is Record<string, unknown> => !!f && typeof f === 'object' && !!str(f.text).trim())
        .map((f) => ({ text: str(f.text).trim(), src: https(f.src) })),
      mcqs: (Array.isArray(t.mcqs) ? t.mcqs : []).filter((x): x is string => typeof x === 'string'),
      newMcqs: (Array.isArray(t.newMcqs) ? t.newMcqs : [])
        .filter((q): q is Record<string, unknown> => !!q && typeof q === 'object')
        .filter((q) => !!str(q.id) && !!str(q.q) && Array.isArray(q.options) && q.options.length >= 2)
        .filter((q) => typeof q.answer === 'number' && q.answer >= 0 && q.answer < (q.options as unknown[]).length)
        .map((q) => ({
          id: str(q.id),
          q: str(q.q),
          options: (q.options as unknown[]).map((o) => str(o)),
          answer: q.answer as number,
          explain: str(q.explain),
          src: https(q.src),
          level: 'core' as const,
        })),
    }))
    .filter((t) => t.theme);
}

export function unwrapModule(mod: unknown): unknown {
  return mod && typeof mod === 'object' && 'default' in (mod as object) ? (mod as { default: unknown }).default : mod;
}
