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
let TOPIC_ORDER: typeof import('../data').TOPIC_ORDER;
const TOPICS_ORDERED = () => TOPIC_ORDER;

beforeAll(async () => {
  (globalThis as unknown as { window: unknown }).window = fakeWindow;
  ({ App } = await import('../App'));
  ({ TOPICS, PATTERNS, REPEATS_BY_TOPIC, TOPIC_ORDER } = await import('../data'));
  ({ mainAnswers, clozeStore } = await import('../lib/store'));
  ({ KeyPointList } = await import('../components/KeyPoints'));
});

function render(hash: string) {
  fakeWindow.location.hash = hash;
  return renderToString(createElement(App));
}

const strip = (html: string) => html.replace(/<!-- -->/g, '');

describe('pages render', () => {
  it('home: Continue only when there is something to continue, then the cards', () => {
    const html = strip(render('#/'));
    expect(html).toContain('RBI Grade A General Awareness');
    expect(html).toContain('Mon 18 Jan 2027');
    expect(html).not.toContain('Start a mixed quiz');
    expect(html).not.toContain('class="topic-list"');
    expect(html).not.toContain('card-continue'); // first visit
    expect(html).toMatch(/Start here\. \d+ points in \d+ topics/);
    expect(html).toContain('href="#/topics"');
    expect(html).toContain('href="#/practice"');
    expect(html).toContain('my mistakes (0), marked (0)');
    expect(html).toContain('Content checked up to');
    if (PATTERNS) expect(html).toContain('href="#/patterns"');
    else expect(html).not.toContain('href="#/patterns"');
  });

  it('home: Continue returns to the notes heading last read, or the next part once ticked', async () => {
    const { lastPlaceStore, readStore } = await import('../lib/store');
    const [a, b] = [TOPICS_ORDERED()[0], TOPICS_ORDERED()[1]];
    try {
      lastPlaceStore.set({ topic: a.id, tab: 'notes', heading: 'x-heading' });
      let html = strip(render('#/'));
      expect(html).toContain('card-continue');
      expect(html).toContain(`href="#/t/${a.id}/notes/x-heading"`);
      expect(html).toContain('Notes, topic 1 of');
      readStore.set({ [a.id]: { notes: true } });
      html = strip(render('#/'));
      expect(html).toContain(`href="#/t/${b.id}/notes"`);
      expect(html).toContain('Notes, topic 2 of');
      lastPlaceStore.set({ topic: a.id, tab: 'crash' });
      readStore.set({ [a.id]: { cc: true } });
      html = strip(render('#/'));
      expect(html).toContain(`href="#/t/${b.id}/crash"`);
      expect(html).toMatch(/1 of \d+ topics read/);
    } finally {
      lastPlaceStore.set(null);
      readStore.set({});
    }
  });

  it('videos: page in watching order, on their topic, and nothing but stills before a tap', async () => {
    const { VIDEOS } = await import('../videos');
    expect(VIDEOS.length).toBeGreaterThan(0);
    const html = strip(render('#/videos'));
    expect(html).not.toContain('<video');
    let at = -1;
    for (const v of VIDEOS) {
      const p = html.indexOf(`./videos/${v.id}.jpg`);
      expect(p, v.id).toBeGreaterThan(at);
      at = p;
      const hash = v.for === 'crash' ? '#/summary' : v.for === 'terms' || v.for === 'forms' ? '#/terms' : v.for === 'asked' ? '#/patterns' : `#/t/${v.for}/crash`;
      expect(strip(render(hash)), v.id).toContain(`./videos/${v.id}.jpg`);
      for (const ext of ['mp4', 'jpg']) expect(readdirSync(join(__dirname, '../../public/videos')), v.id).toContain(`${v.id}.${ext}`);
    }
    expect(strip(render('#/'))).toContain('href="#/videos"');
  });

  it('stories: on the homepage above everything else, one list, every page renders and leads to the questions', async () => {
    const { STORIES, FORMS } = await import('../stories');
    const home = strip(render('#/'));
    expect(home.indexOf('#/story/')).toBeGreaterThan(-1);
    expect(home.indexOf('#/story/')).toBeLessThan(home.indexOf('id="search"'));
    const list = strip(render('#/stories'));
    for (const s of STORIES) {
      expect(list, s.id).toContain(`href="#/story/${s.id}"`);
      const html = strip(render(`#/story/${s.id}`));
      expect(html, s.id).toContain('class="exam-box"');
      expect(html, s.id).toContain(`href="#/t/${s.topic}/mcq"`);
      expect(html, s.id).not.toMatch(/\*\*|:::/);
      if (s.set === 'topic') expect(strip(render(`#/t/${s.topic}/crash`))).toContain(`href="#/story/${s.id}"`);
    }
    expect(strip(render('#/story/nope'))).toContain('Page not found');
    const { GLOSSARY } = await import('../data');
    const ids = GLOSSARY.entries.filter((t) => t.full).map((t) => t.id);
    expect(Object.keys(FORMS).sort()).toEqual([...ids].sort());
    const forms = strip(render('#/full-forms'));
    for (const id of ids) expect(forms).toContain(`href="#/terms/${id}"`);
  });

  it('topics page: numbered rows with one status line, never "Not started" for a read part', async () => {
    const { readStore } = await import('../lib/store');
    const first = TOPICS_ORDERED()[0];
    readStore.set({ [first.id]: { cc: true } });
    try {
      const html = strip(render('#/topics'));
      for (const t of TOPICS) expect(html).toContain(t.title.replace(/&/g, '&amp;'));
      expect(html).not.toContain('Not started');
      expect(html).toContain(`href="#/t/${first.id}/notes"`);
      expect(html).toMatch(/Crash course <span aria-hidden="true">✓<\/span>/);
    } finally {
      readStore.set({});
    }
  });

  it('one-page crash course with the self-test toggle', () => {
    const html = render('#/summary');
    expect(html).toContain('All crash course points on one page');
    expect(html).toContain('Test myself: hide the bold words');
    expect(html).not.toMatch(/1\u00A0min read/);
    for (const t of TOPICS) expect(html).toContain(`id="kp-${t.id}"`);
  });

  it('every topic: three tabs, one part on screen, the current tab marked; old links still work', () => {
    const tabHtml = (html: string) => html.slice(html.indexOf('class="tabs"'), html.indexOf('</nav>', html.indexOf('class="tabs"')));
    for (const t of TOPICS) {
      const cases: [string, string][] = [
        [`#/t/${t.id}`, 'Notes'],
        [`#/t/${t.id}/notes`, 'Notes'],
        [`#/t/${t.id}/keypoints`, 'Crash course'],
        [`#/t/${t.id}/crash`, 'Crash course'],
        [`#/summary/${t.id}`, 'Crash course'],
        [`#/t/${t.id}/mcq`, 'Questions'],
      ];
      for (const [hash, part] of cases) {
        const html = strip(render(hash));
        expect(html, hash).toMatch(/Topic \d+ of \d+/);
        expect(tabHtml(html), hash).toMatch(new RegExp(`aria-current="page"[^>]*>${part}`));
        expect(tabHtml(html)).not.toContain('Key points');
        const core = t.mcqs.filter((m) => m.level !== 'extra').length;
        if (part === 'Crash course') {
          expect(html).toContain('kp-list');
          expect(html).toContain('points to remember');
          expect(html).not.toContain('class="quiz"');
          expect(html).toMatch(/Next topic: |Finish crash course/);
        } else if (part === 'Notes') {
          expect(html).not.toContain('kp-list');
          expect(html).not.toContain('class="quiz"');
          expect(html).toContain('The full detail behind the points');
          expect(html).toContain('Practise this topic');
          if (t.notes.includes('\n## ')) expect(html).toMatch(/<h2 id="h-/);
        } else {
          expect(html).not.toContain('kp-list');
          if (core) {
            expect(html).toContain(`Question 1 of ${core}`);
            expect(html).toContain('Show answer');
            expect(html).not.toContain('Answer A:');
          }
          const extra = t.mcqs.length - core;
          if (extra) expect(html).toContain(`Extra practice <span class="num">(${extra})</span>`);
        }
      }
    }
    // Topic 14: the crash course ends with "Finish crash course", the others with "All topics".
    const last = TOPICS_ORDERED()[TOPICS_ORDERED().length - 1];
    expect(strip(render(`#/t/${last.id}/crash`))).toContain('Finish crash course');
    expect(strip(render(`#/t/${last.id}/mcq`))).toContain('>All topics<');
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
      expect(html).toContain('must-do question');
    }
    const withRepeats = TOPICS.find((x) => (REPEATS_BY_TOPIC.get(x.id) ?? []).length > 0);
    if (withRepeats) {
      const html = strip(render(`#/t/${withRepeats.id}`));
      expect(html).toContain('What past papers asked on this topic');
      expect(html).not.toMatch(/<details class="asked"[^>]* open/);
    }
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
    const p = strip(render('#/practice'));
    expect(p).toContain('How many questions?');
    expect(p).toContain('My mistakes <span class="num">(0)</span>');
    expect(p).toContain('50 questions in 30 minutes');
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
    expect(render('#/t/monetary-policy/crash')).toMatch(/class="term"[^>]*>(SDF|repo|Standing Deposit Facility)</);
    expect(render('#/t/monetary-policy')).toMatch(/class="term"[^>]*>(SDF|Standing Deposit Facility)</);
    const topic = render('#/t/monetary-policy/mcq');
    // Questions and options: no term cards, before or after the answer is shown.
    const quizPart = (html: string) => html.slice(html.indexOf('class="quiz"'));
    const before = quizPart(topic);
    expect(before).toContain('class="options');
    expect(before).not.toContain('class="term');
    const first = TOPICS.find((t) => t.id === 'monetary-policy')!.mcqs.find((m) => m.level === 'core')!;
    mainAnswers.reveal(first.id);
    try {
      const after = quizPart(render('#/t/monetary-policy/mcq'));
      expect(after).toContain('Hide answer');
      expect(after).not.toContain('class="term');
    } finally {
      mainAnswers.clear([first.id]);
    }
  });

  it('self-test ("hide the bold words") shows no term cards (they could give the answer away)', () => {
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
    for (const hash of ['#/', '#/summary', '#/topics', '#/practice', '#/patterns', '#/mistakes', '#/marked', '#/terms', `#/t/${TOPICS[0].id}`]) {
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
