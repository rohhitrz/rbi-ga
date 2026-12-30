import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { TERM_BY_ID, TERM_MATCHER, TOPIC_BY_ID } from '../data';
import { splitTerms, termCard, useOpenTerm, type Term } from '../lib/glossary';
import { href } from '../lib/router';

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

/** A term in running text: dotted underline; hover, focus or tap shows its card. */
export function TermLink({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const open = useOpenTerm();
  const isOpen = !!open && open.el === ref.current;
  const term = TERM_BY_ID.get(id);
  if (!term) return <>{children}</>;

  const toggle = () => {
    clearTimers();
    const el = ref.current;
    if (!el) return;
    const cur = termCard.get();
    termCard.set(cur && cur.el === el && cur.pinned ? null : { id, el, pinned: true });
  };
  const onKey = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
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
      aria-label={`${typeof children === 'string' ? children : term.term}: show meaning`}
      onClick={toggle}
      onKeyDown={onKey}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        window.clearTimeout(closeTimer);
        const cur = termCard.get();
        if (cur?.pinned) return;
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
        // Keyboard focus (not a click) shows the card without pinning it.
        const el = e.currentTarget;
        let visible = false;
        try {
          visible = el.matches(':focus-visible');
        } catch {
          visible = false;
        }
        if (visible && !termCard.get()?.pinned) termCard.set({ id, el, pinned: false });
      }}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        const card = document.getElementById('term-card');
        if (next && card?.contains(next)) return;
        const cur = termCard.get();
        if (cur && cur.el === e.currentTarget && !cur.pinned) termCard.set(null);
      }}
    >
      {children}
    </span>
  );
}

/** Plain text with glossary terms marked. `seen` limits marks to the first use per section. */
export function TermText({ text, seen }: { text: string; seen?: Set<string> }) {
  const pieces = splitTerms(text, TERM_MATCHER, seen);
  if (pieces.length === 1 && !pieces[0].id) return <>{text}</>;
  return (
    <>
      {pieces.map((p, i) =>
        p.id ? (
          <TermLink key={i} id={p.id}>
            {p.text}
          </TermLink>
        ) : (
          <Fragment key={i}>{p.text}</Fragment>
        ),
      )}
    </>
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

function notesHref(t: Term): string | null {
  if (!t.topic || !TOPIC_BY_ID.has(t.topic)) return null;
  return t.heading ? href.topic(t.topic, 'notes', t.heading) : href.topic(t.topic, 'notes');
}

/** The one floating card for the term that is open. Mounted once, in App. */
export function TermCard() {
  const open = useOpenTerm();
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean } | null>(null);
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
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    const margin = 8;
    const topBar = 64;
    let left = r.left + r.width / 2 - cw / 2;
    left = Math.max(margin, Math.min(left, vw - cw - margin));
    const below = r.bottom + 8;
    const aboveTop = r.top - ch - 8;
    const fitsBelow = below + ch <= vh - margin;
    const above = !fitsBelow && aboveTop >= topBar;
    const top = above ? aboveTop : Math.min(below, Math.max(margin, vh - ch - margin));
    setPos({ top, left, above });
  }, [open]);

  useLayoutEffect(() => {
    setPos(null);
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => place();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        const el = open.el;
        termCard.set(null);
        if (el.isConnected) el.focus({ preventScroll: true });
      }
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
  const notes = notesHref(term);
  const topic = TOPIC_BY_ID.get(term.topic);
  return (
    <div
      id="term-card"
      ref={cardRef}
      className={pos?.above ? 'term-card above' : 'term-card'}
      role="dialog"
      aria-label={`Meaning of ${term.term}`}
      style={pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }}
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
        {notes && <a href={notes}>Read in {topic ? topic.title : 'notes'}</a>}
        <a href={href.terms(term.id)}>All key terms</a>
      </p>
    </div>
  );
}
