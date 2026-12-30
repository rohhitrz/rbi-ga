import { useEffect, useRef, useState } from 'react';

export interface TocItem {
  /** DOM id of the target element. */
  id: string;
  label: string;
  level?: number;
  /** Optional hash to set (without history entry) when selected. */
  hash?: string;
}

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function scrollToId(id: string, smooth = true) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ block: 'start', behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  return true;
}

function useActive(idList: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = idList.join('|');
  useEffect(() => {
    const ids = key ? key.split('|') : [];
    if (!('IntersectionObserver' in window) || ids.length === 0) return;
    const seen = new Map<string, boolean>();
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        const first = ids.find((id) => seen.get(id));
        if (first) setActive(first);
      },
      { rootMargin: '-72px 0px -60% 0px' },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [key]);
  return active;
}

export function Toc({
  items,
  title = 'On this page',
  sticky,
  variant = 'both',
  showActive,
  onActive,
}: {
  items: TocItem[];
  title?: string;
  sticky?: boolean;
  /** mobile = collapsible box (hidden on wide screens); desktop = sidebar (wide screens only). */
  variant?: 'mobile' | 'desktop' | 'both';
  /** Mobile box: show the section on screen as the label, e.g. "3 of 14: Banking". */
  showActive?: (item: TocItem, index: number) => string;
  /** Told when the section on screen changes. */
  onActive?: (id: string) => void;
}) {
  const active = useActive(items.map((i) => i.id));
  useEffect(() => {
    if (active && onActive) onActive(active);
  }, [active]);
  const activeIndex = active ? items.findIndex((i) => i.id === active) : -1;
  const label = showActive && activeIndex >= 0 ? showActive(items[activeIndex], activeIndex) : title;
  const mobileRef = useRef<HTMLDetailsElement>(null);
  if (items.length < 2) return null;

  const select = (it: TocItem) => {
    if (mobileRef.current) mobileRef.current.open = false;
    if (it.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + it.hash);
    }
    scrollToId(it.id);
  };

  const list = (
    <ol className="toc-list">
      {items.map((it) => (
        <li key={it.id} className={`lvl-${it.level ?? 2}`}>
          <a
            href={it.hash ?? `#${it.id}`}
            className={active === it.id ? 'current' : undefined}
            onClick={(e) => {
              e.preventDefault();
              select(it);
            }}
          >
            {it.label}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      {variant !== 'desktop' && (
        <details className={`toc-mobile${sticky ? ' sticky' : ''}`} ref={mobileRef}>
          <summary>
            {label !== title && <span className="sr-only">{title}: </span>}
            <span className="toc-label">{label}</span>
          </summary>
          {list}
        </details>
      )}
      {variant !== 'mobile' && (
        <nav className="toc-desktop" aria-label={title}>
          <p className="toc-title">{title}</p>
          {list}
        </nav>
      )}
    </>
  );
}
