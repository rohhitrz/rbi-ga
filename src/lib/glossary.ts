import { useSyncExternalStore } from 'react';

export interface Term {
  id: string;
  term: string;
  /** Official expansion, if one exists. */
  full: string | null;
  /** Said when the term is a name rather than an abbreviation. */
  nameNote: string | null;
  meaning: string;
  example: string | null;
  /** Topic id whose notes cover the term, and the notes heading slug. */
  topic: string;
  heading: string | null;
  /** Text forms that get a tap card in the notes and crash course. */
  match: string[];
  src: string | null;
}

export interface Glossary {
  asOf: string;
  entries: Term[];
  /** Phrases that must never get a card (they contain a term form with another meaning). */
  skip: string[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Turn content/meta/glossary.json into a Glossary, dropping unusable rows. */
export function normaliseGlossary(raw: unknown): Glossary {
  const empty: Glossary = { asOf: '', entries: [], skip: [] };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const g = raw as Record<string, unknown>;
  const seen = new Set<string>();
  const entries: Term[] = [];
  for (const e of Array.isArray(g.entries) ? g.entries : []) {
    if (!e || typeof e !== 'object') continue;
    const r = e as Record<string, unknown>;
    const id = str(r.id).trim();
    const term = str(r.term).trim();
    const meaning = str(r.meaning).trim();
    if (!id || !term || !meaning || seen.has(id)) continue;
    seen.add(id);
    entries.push({
      id,
      term,
      full: strOrNull(r.full),
      nameNote: strOrNull(r.nameNote),
      meaning,
      example: strOrNull(r.example),
      topic: str(r.topic).trim(),
      heading: strOrNull(r.heading),
      match: (Array.isArray(r.match) ? r.match : []).map(str).filter((m) => m.trim()),
      // Only web links: the value goes into an href.
      src: /^https?:\/\//i.test(str(r.src).trim()) ? str(r.src).trim() : null,
    });
  }
  return {
    asOf: str(g.asOf),
    entries,
    skip: (Array.isArray(g.skip) ? g.skip : []).map(str).filter(Boolean),
  };
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Regex source for one form. Case-sensitive; a lowercase-initial form also matches capitalised;
 * an all-caps form also matches with a trailing "s"; no letter or digit may touch either side.
 * (Keep in step with scripts/glossary-hits.mjs.)
 */
export function formSource(form: string): string {
  let p = esc(form);
  if (/^[a-z]/.test(form)) p = `[${form[0]}${form[0].toUpperCase()}]${esc(form.slice(1))}`;
  const plural = /^[A-Z0-9&().-]+$/.test(form) && /[A-Z]$/.test(form) ? 's?' : '';
  return p + plural;
}

export interface Matcher {
  re: RegExp | null;
  /** Form (exactly as listed) -> term id; skip phrases map to "". */
  idForGroup: string[];
}

/** One regex for all forms: longest forms first, so "reverse repo" beats "repo" at the same place. */
export function buildMatcher(g: Glossary): Matcher {
  const forms: { form: string; id: string }[] = [];
  for (const e of g.entries) for (const f of e.match) forms.push({ form: f, id: e.id });
  for (const s of g.skip) forms.push({ form: s, id: '' });
  forms.sort((a, b) => b.form.length - a.form.length);
  if (!forms.length) return { re: null, idForGroup: [] };
  const body = forms.map((f) => `(${formSource(f.form)})`).join('|');
  try {
    return {
      re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, 'gu'),
      idForGroup: forms.map((f) => f.id),
    };
  } catch {
    // Old browsers without lookbehind: lose the term cards, keep the site.
    return { re: null, idForGroup: [] };
  }
}

export interface Piece {
  text: string;
  /** Term id when this piece is a term. */
  id?: string;
}

/**
 * Split text into plain pieces and term pieces. `seen` holds ids already marked in this section:
 * only the first use of a term in a section gets a card (it is updated in place).
 */
export function splitTerms(text: string, m: Matcher, seen?: Set<string>): Piece[] {
  if (!m.re || !text) return [{ text }];
  const out: Piece[] = [];
  let last = 0;
  m.re.lastIndex = 0;
  for (const hit of text.matchAll(m.re)) {
    const group = hit.slice(1).findIndex((v) => v !== undefined);
    const id = group >= 0 ? m.idForGroup[group] : '';
    if (!id || (seen && seen.has(id))) continue;
    seen?.add(id);
    const start = hit.index ?? 0;
    if (start > last) out.push({ text: text.slice(last, start) });
    out.push({ text: hit[0], id });
    last = start + hit[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text }];
}

/* ---------- Which term card is open (one at a time) ---------- */

export interface OpenTerm {
  id: string;
  el: HTMLElement;
  /** Opened by hover (closes when the pointer leaves) or pinned by tap/click/keyboard. */
  pinned: boolean;
  /** Pinned from the keyboard: move focus into the card. */
  focusCard?: boolean;
}

let open: OpenTerm | null = null;
const listeners = new Set<() => void>();

export const termCard = {
  get: () => open,
  set(next: OpenTerm | null) {
    if (open && next && open.el === next.el && open.pinned === next.pinned) return;
    open = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useOpenTerm(): OpenTerm | null {
  return useSyncExternalStore(termCard.subscribe, termCard.get, termCard.get);
}

/** Whether the card is open on this element. Re-renders only when that answer changes. */
export function useIsOpenOn(ref: { current: HTMLElement | null }): boolean {
  return useSyncExternalStore(
    termCard.subscribe,
    () => !!ref.current && termCard.get()?.el === ref.current,
    () => false,
  );
}
