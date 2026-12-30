import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module without types
import { validateGlossary, validatePatternAnswers } from '../../scripts/validate-lib.mjs';
import { buildMatcher, normaliseGlossary, splitTerms, type Glossary } from '../lib/glossary';
import { extractHeadings } from '../lib/text';

const dir = join(__dirname, '..', '..', 'content');
const raw = JSON.parse(readFileSync(join(dir, 'meta', 'glossary.json'), 'utf8'));
const G = normaliseGlossary(raw);
const topics = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { id: string; notes: string; keyPoints: string[] });

const g = (entries: Partial<Glossary['entries'][number]>[], skip: string[] = []): Glossary =>
  normaliseGlossary({ entries: entries.map((e) => ({ meaning: 'x', topic: 't', ...e })), skip });

describe('glossary matcher', () => {
  const m = buildMatcher(
    g(
      [
        { id: 'repo', term: 'Repo rate', match: ['repo', 'repo rate'] },
        { id: 'rr', term: 'Reverse repo', match: ['reverse repo'] },
        { id: 'nbfc', term: 'NBFC', match: ['NBFC'] },
        { id: 'arc', term: 'ARC', match: ['ARC'] },
      ],
      ['Triparty Repo Agent'],
    ),
  );
  const ids = (s: string, seen?: Set<string>) => splitTerms(s, m, seen).filter((p) => p.id).map((p) => `${p.id}:${p.text}`);

  it('longest form wins, capital first letter allowed', () => {
    expect(ids('the reverse repo and the Repo rate')).toEqual(['rr:reverse repo', 'repo:Repo rate']);
  });
  it('acronym plurals, word boundaries', () => {
    expect(ids('NBFCs and SAARC and ARCs')).toEqual(['nbfc:NBFCs', 'arc:ARCs']);
    expect(ids('NBFC-UL')).toEqual(['nbfc:NBFC']);
  });
  it('skip phrases never get a card', () => {
    expect(ids('a Triparty Repo Agent and a repo')).toEqual(['repo:repo']);
  });
  it('first use per section only', () => {
    const seen = new Set<string>();
    expect(ids('repo, repo', seen)).toEqual(['repo:repo']);
    expect(ids('repo again', seen)).toEqual([]);
  });
  it('text round-trips unchanged', () => {
    const s = 'Policy: repo 6.00%, reverse repo, NBFCs.';
    expect(splitTerms(s, m).map((p) => p.text).join('')).toBe(s);
  });
});

// The real glossary (not the two-entry dev sample loaded by CONTENT_SRC=scripts/samples).
const real = G.entries.length >= 50;

describe.skipIf(!real)('glossary content', () => {
  it('has entries with unique ids, terms and match forms', () => {
    expect(G.entries.length).toBeGreaterThan(200);
    expect(G.entries.length).toBe(raw.entries.length);
    const forms = new Map<string, string>();
    for (const e of G.entries) {
      for (const f of e.match) {
        expect(forms.get(f), `form "${f}" in ${e.id} and ${forms.get(f)}`).toBeUndefined();
        forms.set(f, e.id);
      }
    }
  });
  it('every entry points to a real topic and notes heading', () => {
    const byId = new Map(topics.map((t) => [t.id, t]));
    for (const e of G.entries) {
      const t = byId.get(e.topic);
      expect(t, `${e.id} topic ${e.topic}`).toBeDefined();
      if (e.heading) {
        const slugs = extractHeadings(t!.notes).map((h) => h.slug);
        expect(slugs, `${e.id} heading ${e.heading}`).toContain(e.heading);
      }
    }
  });
  it('plain, short entries without em dashes', () => {
    for (const e of G.entries) {
      expect(e.meaning.split(/\s+/).length, e.id).toBeLessThanOrEqual(55);
      expect(`${e.meaning} ${e.example ?? ''} ${e.full ?? ''}`, e.id).not.toContain('\u2014');
    }
  });
  it('the terms the reader asked about are covered and marked', () => {
    const m = buildMatcher(G);
    const text = topics.map((t) => [...t.keyPoints, t.notes].join('\n')).join('\n');
    const found = new Set(splitTerms(text, m).filter((p) => p.id).map((p) => p.id));
    for (const term of ['repo', 'SDF', 'MSF', 'PRAVAAH', 'UDGAM', 'Utkarsh 2029']) {
      const hit = splitTerms(term, m).find((p) => p.id);
      expect(hit, term).toBeDefined();
      expect(found.has(hit!.id), term).toBe(true);
    }
  });
});

describe.skipIf(!real)('glossary tools and coverage', () => {
  it('every entry with match forms gets at least one card somewhere', () => {
    const m = buildMatcher(G);
    const text = topics.map((t) => [...t.keyPoints, t.notes].join('\n')).join('\n');
    const hit = new Set(splitTerms(text, m).filter((p) => p.id).map((p) => p.id));
    const dead = G.entries.filter((e) => e.match.length && !hit.has(e.id)).map((e) => e.id);
    expect(dead).toEqual([]);
  });
  it('validate accepts the real glossary and rejects broken ones', () => {
    expect(validateGlossary(raw, topics).errors).toEqual([]);
    expect(validateGlossary(raw.entries, topics).errors.length).toBeGreaterThan(0);
    const dup = { ...raw, entries: [raw.entries[0], raw.entries[0]] };
    expect(validateGlossary(dup, topics).errors.join(' ')).toMatch(/duplicate id/);
    const badHeading = { ...raw, entries: [{ ...raw.entries[0], heading: 'no-such-heading' }] };
    expect(validateGlossary(badHeading, topics).errors.join(' ')).toMatch(/no heading/);
  });
  it('the documented hit script runs on the real file', () => {
    const root = join(__dirname, '..', '..');
    const out = execFileSync('node', ['scripts/glossary-hits.mjs', 'content/meta/glossary.json', 'sdf'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(out).toMatch(/^sdf \(.*\): [1-9]\d* hit/m);
  });
});

describe.skipIf(!real)('Most asked answers file', () => {
  const answers = JSON.parse(readFileSync(join(__dirname, '..', '..', 'content', 'meta', 'pattern-answers.json'), 'utf8'));
  const pats = JSON.parse(readFileSync(join(__dirname, '..', '..', 'content', 'meta', 'patterns.json'), 'utf8'));
  it('passes validation and covers every theme', () => {
    const r = validatePatternAnswers(answers, pats, topics);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });
  it('rejects a broken entry', () => {
    const t = answers.themes[0];
    const bad = { themes: [{ ...t, mcqs: ['no-such-id'], newMcqs: [{ id: 'x', q: 'Q', options: ['a', 'b'], answer: 3, explain: '', src: 'http://x' }] }] };
    const e = validatePatternAnswers(bad, pats, topics).errors.join(' ');
    expect(e).toMatch(/does not exist/);
    expect(e).toMatch(/5 options/);
    expect(e).toMatch(/bad answer index/);
  });
});

