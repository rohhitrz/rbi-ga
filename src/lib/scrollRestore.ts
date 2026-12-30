/**
 * Remember where the reader was on each page, so Back (or a swipe back) returns to the same spot,
 * for example after opening "All key terms" from a term card. Link clicks start at the usual place.
 */
const positions = new Map<string, number>();
let linkNav = false;
let restoreTarget: number | null = null;

const MAX = 50;

export function initScrollRestore() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    window.history.scrollRestoration = 'manual';
  } catch {
    /* not supported */
  }
  // A click on an in-page link means "go somewhere new", not "go back".
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (a) linkNav = true;
    },
    true,
  );
  window.addEventListener(
    'hashchange',
    (e) => {
      try {
        const old = new URL(e.oldURL).hash || '#/';
        positions.delete(old);
        positions.set(old, window.scrollY);
        if (positions.size > MAX) positions.delete(positions.keys().next().value as string);
      } catch {
        /* ignore */
      }
      const now = window.location.hash || '#/';
      restoreTarget = !linkNav && positions.has(now) ? positions.get(now)! : null;
      linkNav = false;
    },
    true,
  );
}

/** Called after a route renders: true if a Back position was restored (skip the default scroll). */
export function takeRestore(): number | null {
  const y = restoreTarget;
  restoreTarget = null;
  return y;
}
