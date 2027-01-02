import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOPIC_ORDER } from '../content';
import { countWords } from '../lib/reading';
import { parseBody, parseStory, type Part, type RowBlock } from '../lib/story';

const dir = join(__dirname, '../../content/stories');
const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
const rows = (parts: Part[], type: RowBlock) => parts.flatMap((p) => (p.kind === 'rows' && p.type === type ? [p.rows] : []));

describe('story parser', () => {
  it('splits text, drawings and boxes, with sub-branches', () => {
    const parts = parseBody('Hi\n\n:::tree T\n- a | n\n-- b\n:::\n\n:::ask Q?\nA\n:::\nend');
    expect(parts.map((p) => p.kind)).toEqual(['md', 'rows', 'text', 'md']);
    expect(rows(parts, 'tree')[0]).toEqual([
      { depth: 1, cells: ['a', 'n'] },
      { depth: 2, cells: ['b'] },
    ]);
  });
  it('keeps empty cells in their place', () => {
    expect(parseBody(':::parts T\n- a | 15 |\n- b | | c\n:::')).toMatchObject([{ rows: [{ cells: ['a', '15', ''] }, { cells: ['b', '', 'c'] }] }]);
  });
  it('refuses unknown and unclosed blocks', () => {
    expect(() => parseBody(':::foo\n:::')).toThrow(/unknown/);
    expect(() => parseBody(':::ask q\nx')).toThrow(/not closed/);
    expect(() => parseBody(':::ask q\nx\n:::trick t\n:::')).toThrow(/not closed/);
    expect(() => parseBody('x\n:::')).toThrow(/closes nothing/);
  });
});

describe.each(files)('story %s', (f) => {
  const raw = readFileSync(join(dir, f), 'utf8');
  const s = parseStory(f.replace('.md', ''), raw, countWords);
  it('is complete', () => {
    expect(TOPIC_ORDER).toContain(s.topic);
    expect(Number.isInteger(s.order)).toBe(true);
    expect(s.parts[0].kind).toBe('md');
    expect(s.words).toBeGreaterThan(800);
    const [exam, recap, forms] = (['exam', 'recap', 'forms'] as const).map((t) => rows(s.parts, t));
    expect(exam.length).toBe(1);
    expect(exam[0].length).toBeGreaterThanOrEqual(4);
    expect(exam[0].length).toBeLessThanOrEqual(8);
    expect(recap.length).toBe(1);
    for (const r of recap[0]) expect(r.cells.length, r.cells[0]).toBeGreaterThanOrEqual(2);
    for (const r of forms.flat()) expect(r.cells.length, r.cells[0]).toBeGreaterThanOrEqual(2);
  });
  it('has well-formed drawings', () => {
    for (const p of s.parts) {
      if (p.kind !== 'rows') continue;
      expect(p.rows.length, p.type).toBeGreaterThan(1);
      if (p.type === 'vs' || p.type === 'switch' || p.type === 'time' || p.type === 'term') for (const r of p.rows) expect(r.cells.length, p.title).toBe(2);
      if (p.type === 'parts') for (const r of p.rows) expect(r.cells[1], p.title).toMatch(/\d/);
    }
  });
  it('is plain Hinglish text: no dashes, Devanagari, links or HTML', () => {
    expect(raw).not.toMatch(/[\u2013\u2014\u0900-\u097F]/);
    expect(raw).not.toMatch(/https?:|<[a-z]/i);
  });
});

it('no two stories share a place', () => {
  const places = files.map((f) => {
    const s = parseStory(f, readFileSync(join(dir, f), 'utf8'), countWords);
    return `${s.set}/${s.order}`;
  });
  expect(new Set(places).size).toBe(places.length);
});
