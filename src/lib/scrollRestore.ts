/**
 * Remember where the reader was on each page, so Back (or a swipe back) returns to the same spot,
 * for example after opening "All key terms" from a term card. A reload, or a phone bringing back a
 * tab it had unloaded, also returns to the spot. A plain link click starts at the usual place.
 */

/** The parts of window this module uses (a fake one in tests). */
export interface ScrollEnv {
  addEventListener(type: string, fn: (e: Event) => void, capture?: boolean): void;
  location: { hash: string };
  scrollY: number;
  history?: { scrollRestoration?: string };
  sessionStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void };
  performance?: { getEntriesByType?(t: string): unknown[] };
  document?: { addEventListener(type: string, fn: () => void): void; visibilityState?: string };
}

const KEY = 'rbiga2:scroll';
/** Spots of earlier pages in this tab, so Back still returns to them after a reload. */
const SPOTS_KEY = 'rbiga2:spots';
const MAX = 50;

const positions = new Map<string, number>();
let linkNav = false;
let restoreTarget: number | null = null;

const hashOf = (h: string) => h || '#/';

export function initScrollRestore(
  env: ScrollEnv | undefined = typeof window === 'undefined' ? undefined : (window as unknown as ScrollEnv),
) {
  if (!env || !env.addEventListener) return;
  positions.clear();
  linkNav = false;
  restoreTarget = null;
  try {
    if (env.history) env.history.scrollRestoration = 'manual';
  } catch {
    /* not supported */
  }

  // Spots of earlier pages, kept for this tab (survive a reload).
  try {
    const raw = env.sessionStorage?.getItem(SPOTS_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : null;
    if (Array.isArray(list))
      for (const p of list.slice(-MAX))
        if (Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'number') positions.set(p[0], p[1]);
  } catch {
    /* storage blocked or bad data */
  }
  const saveSpots = () => {
    try {
      env.sessionStorage?.setItem(SPOTS_KEY, JSON.stringify([...positions]));
    } catch {
      /* storage blocked */
    }
  };

  // Reload, or a tab the phone brought back: return to the saved spot of the same page.
  try {
    const nav = (env.performance?.getEntriesByType?.('navigation')?.[0] as { type?: string } | undefined)?.type;
    const saved = env.sessionStorage?.getItem(KEY);
    if (saved && (nav === 'reload' || nav === 'back_forward')) {
      const s = JSON.parse(saved) as { hash?: string; y?: number };
      if (s.hash === hashOf(env.location.hash) && typeof s.y === 'number' && s.y > 0) restoreTarget = s.y;
    }
  } catch {
    /* storage blocked or bad data */
  }
  const save = () => {
    try {
      env.sessionStorage?.setItem(KEY, JSON.stringify({ hash: hashOf(env.location.hash), y: env.scrollY }));
    } catch {
      /* storage blocked */
    }
  };
  env.addEventListener('pagehide', save);
  env.document?.addEventListener('visibilitychange', () => {
    if (env.document?.visibilityState === 'hidden') save();
  });

  // A plain click on a link to another page means "go somewhere new", not "go back". Bubble phase,
  // so links that handle themselves (contents links: preventDefault + replaceState) are left out.
  env.addEventListener('click', (ev) => {
    const e = ev as MouseEvent;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
    if (!a || a.target === '_blank') return;
    linkNav = a.getAttribute('href') !== hashOf(env.location.hash);
  });

  env.addEventListener(
    'hashchange',
    (ev) => {
      const e = ev as HashChangeEvent;
      try {
        const old = hashOf(new URL(e.oldURL).hash);
        positions.delete(old);
        positions.set(old, env.scrollY);
        if (positions.size > MAX) positions.delete(positions.keys().next().value as string);
        saveSpots();
      } catch {
        /* ignore */
      }
      const now = hashOf(env.location.hash);
      restoreTarget = !linkNav && positions.has(now) ? positions.get(now)! : null;
      linkNav = false;
    },
    true,
  );
}

/** Called after a route renders: the spot to return to (Back or reload), or null for the usual scroll. */
export function takeRestore(): number | null {
  const y = restoreTarget;
  restoreTarget = null;
  return y;
}
