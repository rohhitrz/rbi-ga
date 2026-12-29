import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateAll, validatePatterns, validateTopic } from '../../scripts/validate-lib.mjs';
import { buildTopics, isCore, maxAsOf, normalisePatterns, normaliseTopic, sortTopics, TOPIC_ORDER } from '../content';
import { existsSync } from 'node:fs';
import { daysToExam, formatDate, istToday } from '../lib/dates';
import { extractHeadings, slugify, softBreaks } from '../lib/text';
import type { Topic } from '../types';

const good = {
  id: 'payments',
  title: 'Payments',
  group: 'RBI & Banking',
  asOf: '2026-12-29',
  blurb: 'b',
  keyPoints: ['k1'],
  notes: '## A\n\ntext',
  mcqs: [
    { id: 'payments-001', q: 'q?', options: ['a', 'b', 'c', 'd', 'e'], answer: 2, explain: 'because', src: 'https://rbi.org.in', tag: 'upi', level: 'core', often: true },
  ],
  sources: [{ title: 'RBI', url: 'https://rbi.org.in' }],
};
const clone = () => JSON.parse(JSON.stringify(good));

describe('content validation (scripts/validate-lib.mjs)', () => {
  it('accepts a well-formed topic', () => {
    expect(validateTopic(good, 'payments.json')).toEqual({ errors: [], warnings: [] });
  });

  it('flags missing fields, empty keyPoints, wrong option count, bad answer, empty explain', () => {
    const t = clone();
    delete t.title;
    t.keyPoints = [];
    t.mcqs[0].options = ['a', 'b', 'c', 'd'];
    t.mcqs[0].answer = 5;
    t.mcqs[0].explain = ' ';
    const { errors } = validateTopic(t, 'payments.json');
    expect(errors.join('\n')).toMatch(/title/);
    expect(errors.join('\n')).toMatch(/keyPoints/);
    expect(errors.join('\n')).toMatch(/exactly 5 options/);
    expect(errors.join('\n')).toMatch(/answer must be an integer 0..4/);
    expect(errors.join('\n')).toMatch(/explain/);
  });

  it('flags non-integer answers and duplicate options', () => {
    const t = clone();
    t.mcqs[0].answer = 1.5;
    t.mcqs[0].options = ['a', 'b', 'a', 'd', 'e'];
    const { errors } = validateTopic(t);
    expect(errors.some((e: string) => e.includes('0..4'))).toBe(true);
    expect(errors.some((e: string) => e.includes('duplicate options'))).toBe(true);
  });

  it('warns on a file name / id mismatch and unknown group', () => {
    const t = clone();
    t.group = 'Misc';
    const { errors, warnings } = validateTopic(t, 'other.json');
    expect(errors).toEqual([]);
    expect(warnings.length).toBe(2);
  });

  it('checks level and often', () => {
    const t = clone();
    t.mcqs[0].level = 'must';
    t.mcqs[0].often = 'yes';
    const { errors } = validateTopic(t);
    expect(errors.join('\n')).toMatch(/level must be "core" or "extra"/);
    expect(errors.join('\n')).toMatch(/often must be true or false/);
    const u = clone();
    delete u.mcqs[0].level;
    delete u.mcqs[0].often;
    expect(validateTopic(u).errors).toEqual([]);
    expect(validateTopic(u).warnings.join()).toMatch(/all count as core/);
  });

  it('catches duplicate MCQ ids across files and bad JSON', () => {
    const a = clone();
    const b = clone();
    b.id = 'payments-2';
    const r = validateAll([
      { file: 'payments.json', data: a },
      { file: 'payments-2.json', data: b },
      { file: 'broken.json', parseError: 'Unexpected token' },
    ]);
    expect(r.ok).toBe(false);
    expect(r.results[1].errors.join()).toMatch(/duplicate MCQ id "payments-001"/);
    expect(r.results[2].errors.join()).toMatch(/invalid JSON/);
  });

  it('validates meta/patterns.json on its own', () => {
    const p = {
      asOf: '2026-12-29',
      intro: 'i',
      notes: 'n',
      repeats: [{ theme: 'Repo rate', detail: 'd', kind: 'update', topic: 'payments', seen: '5 papers', rank: 1 }],
      sources: [{ title: 'RBI', url: 'https://rbi.org.in' }],
    };
    expect(validatePatterns(p, ['payments'])).toEqual({ errors: [], warnings: [] });
    const bad = JSON.parse(JSON.stringify(p));
    bad.repeats.push({ theme: '', kind: 'news', rank: 'x' });
    bad.repeats[0].topic = 'nope';
    bad.asOf = '29 Dec';
    const r = validatePatterns(bad, ['payments']);
    expect(r.errors.join('\n')).toMatch(/asOf/);
    expect(r.errors.join('\n')).toMatch(/missing "theme"/);
    expect(r.errors.join('\n')).toMatch(/kind must be/);
    expect(r.errors.join('\n')).toMatch(/rank must be a number/);
    expect(r.warnings.join('\n')).toMatch(/not a known topic id/);
    expect(validatePatterns([]).errors).toHaveLength(1);
  });

  it('meta/patterns.json in ./content (if present) passes', () => {
    const f = join(__dirname, '..', '..', 'content', 'meta', 'patterns.json');
    if (!existsSync(f)) return;
    const dir = join(__dirname, '..', '..', 'content');
    const ids = readdirSync(dir)
      .filter((x) => x.endsWith('.json'))
      .map((x) => JSON.parse(readFileSync(join(dir, x), 'utf8')).id);
    expect(validatePatterns(JSON.parse(readFileSync(f, 'utf8')), ids).errors).toEqual([]);
  });

  it('every file in ./content passes', () => {
    const dir = join(__dirname, '..', '..', 'content');
    const entries = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((file) => ({ file, data: JSON.parse(readFileSync(join(dir, file), 'utf8')) }));
    expect(entries.length).toBeGreaterThan(0);
    const r = validateAll(entries);
    const errs = r.results.flatMap((x) => x.errors.map((e) => `${x.file}: ${e}`));
    expect(errs).toEqual([]);
  });
});

describe('runtime content loading', () => {
  it('normalises and drops unusable MCQs instead of crashing', () => {
    const t = clone();
    t.mcqs.push({ id: 'x', q: '', options: [], answer: 9 });
    t.keyPoints.push(42);
    const n = normaliseTopic(t, '../content/payments.json') as Topic;
    expect(n.mcqs).toHaveLength(1);
    expect(n.keyPoints).toEqual(['k1']);
    expect(normaliseTopic(null)).toBeNull();
    expect(normaliseTopic([])).toBeNull();
  });

  it('defaults level to core and keeps often only when true', () => {
    const t = clone();
    t.mcqs.push({ id: 'p2', q: 'q', options: ['a', 'b', 'c', 'd', 'e'], answer: 0, explain: 'e', level: 'extra', often: 'yes' });
    t.mcqs.push({ id: 'p3', q: 'q', options: ['a', 'b', 'c', 'd', 'e'], answer: 0, explain: 'e', level: 'weird' });
    const n = normaliseTopic(t) as Topic;
    expect(n.mcqs.map((m) => m.level)).toEqual(['core', 'extra', 'core']);
    expect(n.mcqs.map((m) => m.often)).toEqual([true, undefined, undefined]);
    expect(n.mcqs.filter(isCore)).toHaveLength(2);
  });

  it('normalises patterns, sorting by rank and dropping rows without a theme', () => {
    const p = normalisePatterns({
      asOf: '2026-12-29',
      intro: 'i',
      repeats: [
        { theme: 'B', rank: 2, kind: 'update', topic: 't', seen: 3 },
        { theme: '', rank: 0 },
        { theme: 'A', rank: 1 },
        { theme: 'C' },
      ],
      sources: [{ title: 'x', url: 'javascript:alert(1)' }],
    });
    expect(p?.repeats.map((r) => r.theme)).toEqual(['A', 'B', 'C']);
    expect(p?.repeats[1]).toMatchObject({ kind: 'update', seen: '3' });
    expect(p?.repeats[0].kind).toBe('static');
    expect(p?.sources).toEqual([]);
    expect(normalisePatterns(null)).toBeNull();
    expect(normalisePatterns({})).toBeNull();
  });

  it('orders by group, then TOPIC_ORDER, unknown ids last', () => {
    const mk = (id: string, group: string): Topic => ({ ...(normaliseTopic({ ...clone(), id, group }) as Topic) });
    const sorted = sortTopics([
      mk('static-gk', 'Static GK'),
      mk('zzz-extra', 'RBI & Banking'),
      mk('payments', 'RBI & Banking'),
      mk('rbi-basics', 'RBI & Banking'),
      mk('economy-data', 'Economy & Finance'),
      mk('other', 'Weird group'),
    ]).map((t) => t.id);
    expect(sorted).toEqual(['rbi-basics', 'payments', 'zzz-extra', 'economy-data', 'static-gk', 'other']);
    expect(TOPIC_ORDER).toHaveLength(14);
  });

  it('skips duplicate topic ids and duplicate MCQ ids across files', () => {
    const a = clone();
    const b = { ...clone(), id: 'other' };
    const topics = buildTopics({ './content/a.json': { default: a }, './content/b.json': { default: b }, './content/c.json': { default: a } });
    expect(topics.map((t) => t.id).sort()).toEqual(['other', 'payments']);
    expect(topics.reduce((n, t) => n + t.mcqs.length, 0)).toBe(1);
  });

  it('maxAsOf picks the latest valid date', () => {
    const a = normaliseTopic({ ...clone(), asOf: '2026-12-20' }) as Topic;
    const b = normaliseTopic({ ...clone(), asOf: '2026-12-29' }) as Topic;
    const c = normaliseTopic({ ...clone(), asOf: 'soon' }) as Topic;
    expect(maxAsOf([a, b, c])).toBe('2026-12-29');
  });
});

describe('text and date helpers', () => {
  it('extracts headings with unique slugs and line numbers, skipping code fences', () => {
    const md = '## Repo rate\n\ntext\n\n```\n## not a heading\n```\n\n## Repo rate\n### **SDF** details';
    const h = extractHeadings(md);
    expect(h.map((x) => x.slug)).toEqual(['repo-rate', 'repo-rate-1', 'sdf-details']);
    expect(h.map((x) => x.line)).toEqual([1, 9, 10]);
    expect(slugify('CRR & SLR (2026)')).toBe('crr-slr-2026');
  });

  it('turns single newlines into hard breaks but keeps paragraphs', () => {
    expect(softBreaks('I. a\nII. b\n\nWhich?')).toBe('I. a  \nII. b\n\nWhich?');
  });

  it('formats dates and counts days to the exam in IST', () => {
    expect(formatDate('2026-12-29')).toBe('29 Dec 2026');
    // 29 Dec 2026 20:00 UTC is already 30 Dec in India.
    expect(istToday(new Date('2026-12-29T20:00:00Z'))).toBe('2026-12-30');
    expect(daysToExam(new Date('2026-12-29T06:00:00Z'))).toBe(20);
    expect(daysToExam(new Date('2027-01-18T03:00:00Z'))).toBe(0);
    expect(daysToExam(new Date('2027-01-20T03:00:00Z'))).toBe(-2);
  });
});
