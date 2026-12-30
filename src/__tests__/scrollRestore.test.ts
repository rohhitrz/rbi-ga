import { describe, expect, it } from 'vitest';
import { initScrollRestore, takeRestore, type ScrollEnv } from '../lib/scrollRestore';

type Fn = (e: Event) => void;

/** A fake window: links, contents links (preventDefault), Back, reload. */
function fakeEnv(hash = '#/summary', nav = 'navigate', saved: string | null = null, store = new Map<string, string>()) {
  const on: Record<string, Fn[]> = {};
  if (saved) store.set('rbiga2:scroll', saved);
  const env: ScrollEnv & { scrollY: number } = {
    addEventListener: (t, fn) => void (on[t] ||= []).push(fn),
    location: { hash },
    scrollY: 0,
    history: {},
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    performance: { getEntriesByType: () => [{ type: nav }] },
    document: { addEventListener: () => {} },
  };
  const fire = (t: string, e: unknown) => (on[t] || []).forEach((f) => f(e as Event));
  const anchor = (href: string) => ({ closest: () => ({ getAttribute: () => href, target: '' }) });
  const go = (to: string) => {
    const old = `https://x.test/${env.location.hash}`;
    env.location.hash = to;
    fire('hashchange', { oldURL: old });
  };
  return {
    env,
    store,
    click(href: string, opts: { prevented?: boolean; ctrl?: boolean } = {}) {
      fire('click', { defaultPrevented: !!opts.prevented, button: 0, ctrlKey: !!opts.ctrl, target: anchor(href) });
    },
    linkTo(to: string) {
      this.click(to);
      go(to);
    },
    back(to: string) {
      go(to);
    },
    pagehide() {
      fire('pagehide', {});
    },
  };
}

describe('scroll restore', () => {
  it('Back returns to the reading spot', () => {
    const w = fakeEnv();
    initScrollRestore(w.env);
    w.env.scrollY = 9000;
    w.linkTo('#/terms/sdf');
    expect(takeRestore()).toBeNull(); // a link starts at the usual place
    w.back('#/summary');
    expect(takeRestore()).toBe(9000);
  });

  it('a contents link, ctrl-click or same-page link does not spoil the next Back', () => {
    const w = fakeEnv();
    initScrollRestore(w.env);
    w.env.scrollY = 9000;
    w.linkTo('#/t/payments/notes');
    w.click('#sec-mcq', { prevented: true }); // contents link: handled in page, no hashchange
    w.click('#/terms', { ctrl: true }); // opens a new tab
    w.click('#/t/payments/notes'); // the page already shown
    w.back('#/summary');
    expect(takeRestore()).toBe(9000);
  });

  it('a reload returns to the saved spot of the same page only', () => {
    const w = fakeEnv('#/summary', 'reload', JSON.stringify({ hash: '#/summary', y: 4200 }));
    initScrollRestore(w.env);
    expect(takeRestore()).toBe(4200);
    const other = fakeEnv('#/terms', 'reload', JSON.stringify({ hash: '#/summary', y: 4200 }));
    initScrollRestore(other.env);
    expect(takeRestore()).toBeNull();
    const fresh = fakeEnv('#/summary', 'navigate', JSON.stringify({ hash: '#/summary', y: 4200 }));
    initScrollRestore(fresh.env);
    expect(takeRestore()).toBeNull();
  });

  it('saves the spot when the page is hidden', () => {
    const w = fakeEnv('#/summary');
    initScrollRestore(w.env);
    w.env.scrollY = 1234;
    w.pagehide();
    expect(JSON.parse(w.store.get('rbiga2:scroll')!)).toEqual({ hash: '#/summary', y: 1234 });
  });

  it('Back still returns to an earlier page after a reload', () => {
    const w = fakeEnv('#/summary');
    initScrollRestore(w.env);
    w.env.scrollY = 7000;
    w.linkTo('#/terms/sdf');
    // Reload on the terms page: a fresh start of the module in the same tab.
    const r = fakeEnv('#/terms/sdf', 'reload', null, w.store);
    initScrollRestore(r.env);
    takeRestore();
    r.back('#/summary');
    expect(takeRestore()).toBe(7000);
  });
});
