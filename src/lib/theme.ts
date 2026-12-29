import { useEffect } from 'react';
import { themeStore, useStore, type ThemeChoice } from './store';

const COLORS = { light: '#FFFFFF', dark: '#000000' };

export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    const media = m.getAttribute('media') || '';
    const natural = media.includes('dark') ? COLORS.dark : COLORS.light;
    m.setAttribute('content', choice === 'system' ? natural : COLORS[choice]);
  });
}

export function useTheme() {
  const theme = useStore(themeStore);
  useEffect(() => applyTheme(theme), [theme]);
  const cycle = () => {
    const next: ThemeChoice = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
    keepReadingPosition(() => {
      applyTheme(next);
      themeStore.set(next);
    });
  };
  return { theme, cycle };
}

/** "smooth" unless the user asked for reduced motion. */
export function scrollBehavior(): ScrollBehavior {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  } catch {
    return 'auto';
  }
}

/**
 * Run a change that can reflow the page (the dark theme uses bolder headings) and keep the
 * text the reader was looking at in the same place on screen.
 */
export function keepReadingPosition(change: () => void) {
  let anchor: Element | null = null;
  let before = 0;
  try {
    // A point well below the sticky header and topic tabs, so the anchor is page content.
    const y = Math.round(window.innerHeight * 0.4);
    anchor = window.scrollY > 0 ? document.elementFromPoint(Math.round(window.innerWidth / 2), y) : null;
    before = anchor?.getBoundingClientRect().top ?? 0;
  } catch {
    anchor = null;
  }
  change();
  if (!anchor) return;
  const fix = () => {
    if (!anchor || !anchor.isConnected) return;
    const delta = anchor.getBoundingClientRect().top - before;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'auto' });
  };
  requestAnimationFrame(() => {
    fix();
    requestAnimationFrame(fix);
  });
}
