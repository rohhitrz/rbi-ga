/** GitHub-style slug for heading anchors. */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[*_`~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export interface Heading {
  level: number;
  text: string;
  slug: string;
  /** 1-based line number in the markdown source. */
  line: number;
}

/** Plain text of a markdown heading line (strip emphasis/code/links). */
export function plainInline(s: string): string {
  return s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();
}

/** Extract ## and ### headings (skipping fenced code), with unique slugs in document order. */
export function extractHeadings(md: string): Heading[] {
  const out: Heading[] = [];
  const used = new Map<string, number>();
  let inFence = false;
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = plainInline(m[2]);
    const base = slugify(text) || 'section';
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    out.push({ level: m[1].length, text, slug: n ? `${base}-${n}` : base, line: i + 1 });
  }
  return out;
}

/** Make single newlines into markdown hard breaks (for question text with statements I, II, III). */
export function softBreaks(md: string): string {
  return md.replace(/\r\n/g, '\n').replace(/([^\n])\n(?!\n)/g, '$1  \n');
}

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
