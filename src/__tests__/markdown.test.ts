// Checks that every topic's markdown renders as intended (tables really become tables, headings get ids).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Md } from '../components/Md';
import { TOPICS } from '../data';
import { extractHeadings } from '../lib/text';

const html = (md: string, opts: { anchors?: boolean; breaks?: boolean } = {}) =>
  renderToStaticMarkup(createElement(Md, { ...opts, children: md }));

describe('markdown rendering of content', () => {
  for (const t of TOPICS) {
    it(`${t.id}: every GFM table renders and every ## heading has an anchor`, () => {
      const out = html(t.notes, { anchors: true });
      const delimiterRows = (t.notes.match(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/gm) || []).length;
      expect((out.match(/<table>/g) || []).length).toBe(delimiterRows);
      for (const h of extractHeadings(t.notes).filter((x) => x.level === 2)) {
        expect(out).toContain(`id="h-${h.slug}"`);
      }
      expect(out).not.toMatch(/<script/i);
    });
  }

  it('question text keeps statement lines on separate lines', () => {
    const out = html('Consider:\nI. One\nII. Two\n\nWhich is correct?', { breaks: true });
    expect((out.match(/<br\/?>/g) || []).length).toBe(2);
  });

  it('news lines that start with a date show the date muted', () => {
    expect(html('- Dec 5, 2026: RBI did X')).toContain('<span class="date-lead">Dec 5, 2026:</span> RBI did X');
    expect(html('**Dec 5, 2026**: RBI did X')).toContain('<span class="date-lead">Dec 5, 2026</span>: RBI did X');
    expect(html('**RBI** did X on Dec 5, 2026')).not.toContain('date-lead');
  });

  it('raw HTML in content is not rendered', () => {
    expect(html('<img src=x onerror=alert(1)> hi')).not.toContain('<img');
  });
});
