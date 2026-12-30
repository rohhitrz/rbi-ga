import type { ReactNode } from 'react';
import { useTheme } from '../lib/theme';
import { href } from '../lib/router';
import { IconAuto, IconBack, IconHome, IconMoon, IconSun } from './Icons';

export function TopBar({ title, isHome, slot }: { title: string; isHome: boolean; slot?: ReactNode }) {
  const { theme, cycle } = useTheme();
  const back = () => {
    if (window.history.length > 1) window.history.back();
    else window.location.hash = href.home();
  };
  const label = theme === 'system' ? 'System' : theme === 'light' ? 'Light' : 'Dark';
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-left">
          {!isHome && (
            <button type="button" className="icon-btn" onClick={back} aria-label="Back">
              <IconBack />
            </button>
          )}
          <a className="icon-btn" href={href.home()} aria-label="Home" aria-current={isHome ? 'page' : undefined}>
            <IconHome />
          </a>
        </div>
        {slot ?? (
          <div className="topbar-title" title={title}>
            {title}
          </div>
        )}
        <button
          type="button"
          className="theme-btn"
          onClick={cycle}
          aria-label={`Theme: ${label}. Tap to change.`}
          title={`Theme: ${label} (tap to change)`}
        >
          {theme === 'system' ? <IconAuto /> : theme === 'light' ? <IconSun /> : <IconMoon />}
          <span className="theme-label">{label}</span>
        </button>
      </div>
    </header>
  );
}
