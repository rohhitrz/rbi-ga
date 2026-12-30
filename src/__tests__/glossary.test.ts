import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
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

describe('glossary content', () => {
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
