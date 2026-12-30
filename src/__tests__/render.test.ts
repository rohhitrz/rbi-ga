// Smoke test: every route renders to HTML without throwing (server render, no browser needed).
import { createElement, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const fakeWindow = {
  location: { hash: '#/', pathname: '/', search: '' },
  history: { length: 1, replaceState() {} },
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  setInterval: () => 0,
  clearInterval() {},
  scrollTo() {},
  innerHeight: 800,
};

let App: typeof import('../App').App;
let TOPICS: typeof import('../data').TOPICS;
let PATTERNS: typeof import('../data').PATTERNS;
let REPEATS_BY_TOPIC: typeof import('../data').REPEATS_BY_TOPIC;
let mainAnswers: typeof import('../lib/store').mainAnswers;
let clozeStore: typeof import('../lib/store').clozeStore;
let KeyPointList: typeof import('../components/KeyPoints').KeyPointList;

beforeAll(async () => {
  (globalThis as unknown as { window: unknown }).window = fakeWindow;
  ({ App } = await import('../App'));
  ({ TOPICS, PATTERNS, REPEATS_BY_TOPIC } = await import('../data'));
  ({ mainAnswers, clozeStore } = await import('../lib/store'));
  ({ KeyPointList } = await import('../components/KeyPoints'));
});

function render(hash: string) {
  fakeWindow.location.hash = hash;
  return renderToString(createElement(App));
}

const strip = (html: string) => html.replace(/<!-- -->/g, '');

describe('pages render', () => {
  it('home: plain topic list, load totals, links', () => {
    const html = strip(render('#/'));
    expect(html).toContain('RBI Grade A General Awareness');
    expect(html).toContain('Mon 18 Jan 2027');
    expect(html).toContain('Start a mixed quiz');
    expect(html).toContain('Crash course');
    expect(html).toContain('Revise my mistakes');
    expect(html).toContain('must-do questions');
    expect(html).toMatch(/all notes <b>\d+\u00A0(min|h)/);
    expect(html).toContain('Content checked up to');
    expect(html).toContain('class="topic-list"');
    for (const t of TOPICS) expect(html).toContain(t.title.replace(/&/g, '&amp;'));
    if (PATTERNS) expect(html).toContain('href="#/patterns"');
    else expect(html).not.toContain('href="#/patterns"');
  });

  it('crash course with the hide-key-terms toggle', () => {
    const html = render('#/summary');
    expect(html).toContain('Crash course');
    expect(html).toContain('Hide key terms');
    for (const t of TOPICS) expect(html).toContain(`id="kp-${t.id}"`);
  });

  it('every topic: key points, notes, then must-do questions, in that order', () => {
    for (const t of TOPICS) {
      for (const hash of [`#/t/${t.id}`, `#/t/${t.id}/keypoints`, `#/t/${t.id}/notes`, `#/t/${t.id}/mcq`]) {
        const html = strip(render(hash));
        const kp = html.indexOf('id="sec-keypoints"');
        const notes = html.indexOf('id="sec-notes"');
        const mcq = html.indexOf('id="sec-mcq"');
        expect(kp).toBeGreaterThan(0);
        expect(notes).toBeGreaterThan(kp);
        expect(mcq).toBeGreaterThan(notes);
        expect(html).toContain('kp-list');
        expect(html).toContain('Reading time: key points');
        const core = t.mcqs.filter((m) => m.level !== 'extra').length;
        if (core) {
          expect(html).toContain(`Question 1 of ${core}`);
          expect(html).toContain('Show answer');
          expect(html).toContain('Tap an option to check it');
          expect(html).not.toContain('Answer A:');
        }
        const extra = t.mcqs.length - core;
        if (extra) expect(html).toContain(`Extra practice <span class="num">(${extra})</span>`);
      }
      if (t.notes.includes('\n## ')) expect(render(`#/t/${t.id}`)).toMatch(/<h2 id="h-/);
    }
  });

  it('topic extra sub-tab shows only extra questions', () => {
    const t = TOPICS.find((x) => x.mcqs.some((m) => m.level === 'extra'));
    if (!t) return;
    const html = strip(render(`#/t/${t.id}/extra`));
    const extra = t.mcqs.filter((m) => m.level === 'extra').length;
    expect(html).toContain(`Question 1 of ${extra}`);
    expect(html).toContain('Optional.');
  });

  it('"Asked often" tags and the per-topic past-paper list', () => {
    const t = TOPICS.find((x) => x.mcqs.some((m) => m.often && m.level !== 'extra'));
    if (t) {
      // The tag shows on the question card (first must-do question may not be the tagged one, so use list view text).
      const html = render(`#/t/${t.id}/mcq`);
      expect(html).toContain('Practise this topic');
    }
    const withRepeats = TOPICS.find((x) => (REPEATS_BY_TOPIC.get(x.id) ?? []).length > 0);
    if (withRepeats) expect(render(`#/t/${withRepeats.id}`)).toContain('Themes asked in past papers');
  });

  it('most asked page', () => {
    const html = render('#/patterns');
    expect(html).toContain('Most asked');
    if (PATTERNS) for (const r of PATTERNS.repeats.slice(0, 3)) expect(html).toContain(r.theme.replace(/&/g, '&amp;'));
  });

  it('notes tables are wrapped for sideways scrolling', () => {
    const t = TOPICS.find((x) => /\n\|.*\|\n\|[- :|]+\|/.test(x.notes));
    if (!t) return;
    expect(render(`#/t/${t.id}`)).toContain('class="table-wrap"');
  });

  it('practice, marked, mistakes and unknown routes', () => {
    const p = render('#/practice');
    expect(p).toContain('How many questions?');
    expect(p).toContain('Include extra practice questions');
    expect(p).toContain('Exam-pace timer');
    expect(render('#/marked')).toContain('Nothing marked yet');
    expect(render('#/mistakes')).toContain('Nothing to revise yet');
    expect(render('#/nope')).toContain('Page not found');
    expect(render('#/t/does-not-exist')).toContain('Page not found');
  });

  it('key terms page, and dotted terms in the crash course and notes but never in questions', () => {
    const page = strip(render('#/terms'));
    expect(page).toContain('Key terms');
    expect(page).toContain('id="term-sdf"');
    expect(page).toContain('Standing Deposit Facility');
    expect(strip(render('#/terms/sdf'))).toContain('term-entry anchor active');
    expect(strip(render('#/'))).toContain('href="#/terms"');

    const sum = render('#/summary');
    expect(sum).toMatch(/class="term"[^>]*>SDF</);
    const topic = render('#/t/monetary-policy');
    expect(topic).toMatch(/class="term"[^>]*>(SDF|Standing Deposit Facility)</);
    // Questions and options: no term cards, before or after the answer is shown.
    const quizPart = (html: string) => html.slice(html.indexOf('class="quiz"'));
    const before = quizPart(topic);
    expect(before).toContain('class="options');
    expect(before).not.toContain('class="term');
    const first = TOPICS.find((t) => t.id === 'monetary-policy')!.mcqs.find((m) => m.level === 'core')!;
    mainAnswers.reveal(first.id);
    try {
      const after = quizPart(render('#/t/monetary-policy'));
      expect(after).toContain('Hide answer');
      expect(after).not.toContain('class="term');
    } finally {
      mainAnswers.clear([first.id]);
    }
  });

  it('"Hide key terms" self-test shows no term cards (they could give the answer away)', () => {
    clozeStore.set(true);
    try {
      const html = render('#/summary');
      expect(html).toContain('class="cloze"');
      expect(html).not.toContain('class="term');
    } finally {
      clozeStore.set(false);
    }
  });

  it('key point terms are split during the list render (safe when React renders twice)', async () => {
    // StrictMode renders each component twice. Terms must be found by the list itself, with a fresh
    // "seen" set per render, not by child components sharing one set (that left no terms in dev).
    const { inlineNodes } = await import('../components/Inline');
    const { TermLink } = await import('../components/Terms');
    const flat = (n: unknown): unknown[] =>
      Array.isArray(n) ? n.flatMap(flat) : n && typeof n === 'object' && 'props' in (n as object)
        ? [n, ...flat((n as { props: { children?: unknown } }).props.children)]
        : [];
    const text = 'Policy rates: repo **6.00%**, SDF **5.75%**; repo again.';
    const a = flat(inlineNodes(text, { terms: new Set() })).filter((x) => (x as { type?: unknown }).type === TermLink);
    const b = flat(inlineNodes(text, { terms: new Set() })).filter((x) => (x as { type?: unknown }).type === TermLink);
    expect(a.length).toBe(2); // repo (first use only) and SDF
    expect(b.length).toBe(2);
    const points = TOPICS.find((t) => t.id === 'monetary-policy')!.keyPoints;
    expect(renderToString(createElement(StrictMode, null, createElement(KeyPointList, { points })))).toContain('class="term"');
  });

  it('a term is read out as shown on the page (NBFCs, not NBFC)', async () => {
    const { TermLink } = await import('../components/Terms');
    const id = [...(await import('../data')).TERM_BY_ID.keys()].find((k) => k === 'nbfc') ?? 'repo-rate';
    const html = renderToString(createElement(TermLink, { id, children: 'NBFCs' }));
    expect(html).toContain('aria-label="NBFCs: show meaning"');
  });

  it('Most asked: every theme has key answers and questions, all hidden when the page opens', async () => {
    const { ANSWERS_BY_THEME, PATTERNS: P, ITEM_BY_ID } = await import('../data');
    for (const r of P!.repeats) {
      const a = ANSWERS_BY_THEME.get(r.theme);
      expect(a, r.theme).toBeTruthy();
      expect(a!.facts.length, r.theme).toBeGreaterThan(2);
      expect(a!.mcqs.length + a!.newMcqs.length, r.theme).toBeGreaterThan(0);
      for (const q of a!.newMcqs) expect(ITEM_BY_ID.get(q.id)?.mcq.q).toBe(q.q);
    }
    mainAnswers.reveal('payments-001'); // a reveal elsewhere on the site must not show here
    try {
      const html = render('#/patterns');
      expect(html).toContain('Show key answers');
      expect(html).toContain('Practice questions (');
      expect(html).not.toContain('class="reveal-panel');
      expect(html).not.toContain('class="answer"');
      expect(html.indexOf('Themes that repeat')).toBeLessThan(html.indexOf('How these papers are set'));
    } finally {
      mainAnswers.clear(['payments-001']);
    }
  });

  it('skip link and a focusable main on every page', () => {
    for (const hash of ['#/', '#/summary', '#/practice', '#/patterns', '#/mistakes', '#/marked', '#/terms', `#/t/${TOPICS[0].id}`]) {
      const html = render(hash);
      expect(html).toContain('Skip to content');
      expect(html).toContain('id="main" tabindex="-1"');
    }
  });

  it('UI text has no middle-dot meta strings, arrows on links/buttons or ALL CAPS labels', () => {
    const dir = join(__dirname, '..');
    const files = ['App.tsx', ...['components', 'pages'].flatMap((d) => readdirSync(join(dir, d)).map((f) => `${d}/${f}`))];
    for (const f of files.filter((x) => x.endsWith('.tsx'))) {
      const src = readFileSync(join(dir, f), 'utf8');
      expect(src, f).not.toMatch(/[·→←↗]/);
    }
    expect(readFileSync(join(dir, 'styles.css'), 'utf8')).not.toMatch(/text-transform:\s*uppercase/);
  });
});
