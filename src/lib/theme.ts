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
    themeStore.set(next);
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
