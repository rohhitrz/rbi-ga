import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  isValidElement,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { TERM_BY_ID, TERM_MATCHER, TOPIC_BY_ID } from '../data';
import { splitTerms, termCard, useIsOpenOn, useOpenTerm, type Term } from '../lib/glossary';
import { href } from '../lib/router';
import { scrollToId } from './Toc';

const CARD_ID = 'term-card';

/* ---------- Hover timing (mouse only) ---------- */

let openTimer = 0;
let closeTimer = 0;
const clearTimers = () => {
  window.clearTimeout(openTimer);
  window.clearTimeout(closeTimer);
};
function scheduleHoverClose() {
  window.clearTimeout(closeTimer);
  closeTimer = window.setTimeout(() => {
    const cur = termCard.get();
    if (cur && !cur.pinned) termCard.set(null);
  }, 250);
}

/* ---------- Focus handling ---------- */

let suppressFocusOpen = false;
/** Put focus back on a term without its focus handler reopening the card. */
function returnFocus(el: HTMLElement) {
  if (!el.isConnected) return;
  suppressFocusOpen = true;
  try {
    el.focus({ preventScroll: true });
  } finally {
    suppressFocusOpen = false;
  }
}

function isFocusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return false;
  }
}

/** The text a term shows on the page (e.g. "NBFCs"), for its screen reader label. */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** A term in running text: dotted underline; hover, focus or tap shows its card. */
export function TermLink({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isOpen = useIsOpenOn(ref);
  // A card must not outlive its term: when the term leaves the page (for example "Hide key terms"
  // re-renders the key points), close the card that is open on it, so a hidden answer never shows.
  useEffect(() => {
    const el = ref.current;
    return () => {
      const cur = termCard.get();
      if (el && cur && cur.el === el) termCard.set(null);
    };
  }, []);
  const term = TERM_BY_ID.get(id);
  if (!term) return <>{children}</>;
  const shown = textOf(children).trim() || term.term;

  const toggle = (fromKeyboard: boolean) => {
    clearTimers();
    const el = ref.current;
    if (!el) return;
    const cur = termCard.get();
    if (cur && cur.el === el && cur.pinned) termCard.set(null);
    else termCard.set({ id, el, pinned: true, focusCard: fromKeyboard });
  };
  const onKey = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      // Keep page-wide shortcuts (the quiz's Space = show answer) from seeing this key.
      e.stopPropagation();
      toggle(true);
    }
  };
  return (
    <span
      ref={ref}
      className={isOpen ? 'term open' : 'term'}
      role="button"
      tabIndex={0}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-describedby={isOpen ? CARD_ID : undefined}
      aria-label={`${shown}: show meaning`}
      onClick={() => toggle(false)}
      onKeyDown={onKey}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        window.clearTimeout(closeTimer);
        if (termCard.get()?.pinned) return;
        window.clearTimeout(openTimer);
        const el = ref.current;
        openTimer = window.setTimeout(() => el && termCard.set({ id, el, pinned: false }), 200);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        window.clearTimeout(openTimer);
        scheduleHoverClose();
      }}
      onFocus={(e) => {
        // Keyboard focus (not a click) shows this term's card, replacing any other card.
        const el = e.currentTarget;
        if (suppressFocusOpen || !isFocusVisible(el)) return;
        if (termCard.get()?.el === el) return;
        termCard.set({ id, el, pinned: false });
      }}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        const card = document.getElementById(CARD_ID);
        if (next && card?.contains(next)) return;
        const cur = termCard.get();
        if (cur && cur.el === e.currentTarget && !cur.pinned) termCard.set(null);
      }}
    >
      {children}
    </span>
  );
}

/**
 * Plain text split into text and terms. A plain function, not a component: `seen` (first use per
 * section) is filled while the caller renders, so a repeated render with a fresh set gives the same result.
 */
export function termNodes(text: string, seen: Set<string>, keyPrefix = ''): ReactNode[] {
  const pieces = splitTerms(text, TERM_MATCHER, seen);
  return pieces.map((p, i) =>
    p.id ? (
      <TermLink key={`${keyPrefix}${i}`} id={p.id}>
        {p.text}
      </TermLink>
    ) : (
      <Fragment key={`${keyPrefix}${i}`}>{p.text}</Fragment>
    ),
  );
}

/* ---------- Markdown: mark terms in the HTML tree (rehype plugin) ---------- */

interface HNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HNode[];
}

const NO_TERMS = new Set(['a', 'code', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'kbd', 'gterm']);
const SECTION = new Set(['h2', 'h3']);

/** rehype plugin: wrap the first use of each glossary term per ## / ### section in <gterm>. */
export function rehypeTerms() {
  return (tree: HNode) => {
    let seen = new Set<string>();
    const walk = (node: HNode) => {
      const kids = node.children;
      if (!kids) return;
      const next: HNode[] = [];
      for (const child of kids) {
        if (child.type === 'element' && child.tagName && SECTION.has(child.tagName)) seen = new Set();
        if (child.type === 'text' && child.value) {
          const pieces = splitTerms(child.value, TERM_MATCHER, seen);
          for (const p of pieces) {
            if (p.id)
              next.push({
                type: 'element',
                tagName: 'gterm',
                properties: { dataTerm: p.id },
                children: [{ type: 'text', value: p.text }],
              });
            else next.push({ type: 'text', value: p.text });
          }
          continue;
        }
        if (child.type === 'element' && child.tagName && !NO_TERMS.has(child.tagName)) walk(child);
        next.push(child);
      }
      node.children = next;
    };
    walk(tree);
  };
}

/* ---------- The card ---------- */

function notesTarget(t: Term): { hash: string; id: string } | null {
  if (!t.topic || !TOPIC_BY_ID.has(t.topic)) return null;
  return t.heading
    ? { hash: href.topic(t.topic, 'notes', t.heading), id: `h-${t.heading}` }
    : { hash: href.topic(t.topic, 'notes'), id: 'sec-notes' };
}

/**
 * A card link: close the card; when the link points at the page already shown (no hashchange
 * would follow), scroll to its target instead.
 */
function cardLinkClick(e: MouseEvent<HTMLAnchorElement>, hash: string, targetId: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  termCard.set(null);
  if (hash === window.location.hash) {
    e.preventDefault();
    scrollToId(targetId);
  }
}

interface Place {
  top: number;
  left: number;
  maxHeight: number;
}

/** The one floating card for the term that is open. Mounted once, in App. */
export function TermCard() {
  const open = useOpenTerm();
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Place | null>(null);
  const term = open ? TERM_BY_ID.get(open.id) : undefined;

  const place = useCallback(() => {
    const card = cardRef.current;
    if (!open || !card) return;
    if (!open.el.isConnected) {
      termCard.set(null);
      return;
    }
    const r = open.el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const gap = 8;
    const topBar = 64;
    const cw = card.offsetWidth;
    const natural = card.scrollHeight;
    let left = r.left + r.width / 2 - cw / 2;
    left = Math.max(margin, Math.min(left, vw - cw - margin));
    const roomBelow = vh - margin - (r.bottom + gap);
    const roomAbove = r.top - gap - topBar;
    // Below when it fits; else the side with more room, capped so the card never covers its term.
    const below = natural <= roomBelow || roomBelow >= roomAbove;
    const room = Math.min(420, Math.max(120, below ? roomBelow : roomAbove));
    const h = Math.min(natural, room);
    const top = below ? r.bottom + gap : r.top - gap - h;
    setPos({ top, left, maxHeight: room });
  }, [open]);

  useLayoutEffect(() => {
    setPos(null);
    if (open) place();
  }, [open, place]);

  // Pinned from the keyboard: focus moves into the card, so its links are the next Tab stops.
  useEffect(() => {
    if (open?.focusCard) cardRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => place();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const inCard = !!cardRef.current && cardRef.current.contains(document.activeElement);
      termCard.set(null);
      // Only move focus when it was inside the card; a hover card leaves focus where it was.
      if (inCard) returnFocus(open.el);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (cardRef.current?.contains(t) || open.el.contains(t)) return;
      termCard.set(null);
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, place]);

  // Close on navigation.
  useEffect(() => {
    const close = () => termCard.set(null);
    window.addEventListener('hashchange', close);
    return () => window.removeEventListener('hashchange', close);
  }, []);

  if (!open || !term) return null;
  const notes = notesTarget(term);
  const topic = TOPIC_BY_ID.get(term.topic);
  const allHash = href.terms(term.id);

  // Tab past the last link (or Shift+Tab before the first) leaves the card: back to the term.
  const onCardKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !cardRef.current) return;
    const links = [...cardRef.current.querySelectorAll<HTMLElement>('a')];
    const at = links.indexOf(document.activeElement as HTMLElement);
    const leaving = e.shiftKey ? at <= 0 : at === links.length - 1;
    if (!leaving) return;
    e.preventDefault();
    const el = open.el;
    termCard.set(null);
    returnFocus(el);
  };

  return (
    <div
      id={CARD_ID}
      ref={cardRef}
      className="term-card"
      role="dialog"
      aria-label={`Meaning of ${term.term}`}
      tabIndex={-1}
      style={pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight } : { top: 0, left: 0, visibility: 'hidden' }}
      onKeyDown={onCardKey}
      onPointerEnter={(e) => e.pointerType === 'mouse' && window.clearTimeout(closeTimer)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && scheduleHoverClose()}
    >
      <p className="term-card-head">
        <b>{term.term}</b>
        {term.full && <span className="term-full">{term.full}</span>}
      </p>
      {term.nameNote && <p className="term-note">{term.nameNote}</p>}
      <p className="term-meaning">{term.meaning}</p>
      {term.example && <p className="term-example">{term.example}</p>}
      <p className="term-links">
        {notes && (
          <a href={notes.hash} onClick={(e) => cardLinkClick(e, notes.hash, notes.id)}>
            Read in {topic ? topic.title : 'notes'}
          </a>
        )}
        <a href={allHash} onClick={(e) => cardLinkClick(e, allHash, `term-${term.id}`)}>
          All key terms
        </a>
      </p>
    </div>
  );
}
