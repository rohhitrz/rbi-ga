/** Stories: markdown files in content/stories with a small header and `:::type` blocks. */

export type StorySet = 'crash' | 'updates' | 'topic';
export const STORY_SETS: StorySet[] = ['crash', 'updates', 'topic'];

/** Drawings and boxes a story may hold. `ask` and `trick` hold text; the rest hold "- a | b | c" lines. */
export const TEXT_BLOCKS = ['ask', 'trick'] as const;
export const ROW_BLOCKS = ['flow', 'time', 'vs', 'levels', 'parts', 'tree', 'play', 'switch', 'term', 'exam', 'recap', 'forms'] as const;
export type TextBlock = (typeof TEXT_BLOCKS)[number];
export type RowBlock = (typeof ROW_BLOCKS)[number];

export interface Row {
  /** 1 for "-", 2 for "--" (a sub-branch of a tree). */
  depth: number;
  cells: string[];
}

export type Part =
  | { kind: 'md'; text: string }
  | { kind: 'text'; type: TextBlock; title: string; text: string }
  | { kind: 'rows'; type: RowBlock; title: string; rows: Row[] };

export interface Story {
  id: string;
  title: string;
  sub: string;
  set: StorySet;
  topic: string;
  order: number;
  asOf: string;
  parts: Part[];
  /** Words a reader goes through (everything but the header). */
  words: number;
}

const has = <T extends string>(list: readonly T[], v: string): v is T => (list as readonly string[]).includes(v);

export function parseRows(lines: string[]): Row[] {
  const out: Row[] = [];
  for (const line of lines) {
    const m = /^(-{1,2})\s+(.*)$/.exec(line.trim());
    if (m) out.push({ depth: m[1].length, cells: m[2].split(/\s+\|(?=\s|$)/).map((c) => c.trim()) });
  }
  return out;
}

/** Split a story body into markdown and blocks. Throws on an unknown or unclosed block, so a typo never ships. */
export function parseBody(body: string): Part[] {
  const out: Part[] = [];
  let md: string[] = [];
  const flush = () => {
    const text = md.join('\n').trim();
    if (text) out.push({ kind: 'md', text });
    md = [];
  };
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const open = /^:::([a-z]+)\s*(.*)$/.exec(lines[i]);
    if (!open) {
      if (lines[i].startsWith(':::')) throw new Error(`line ${i + 1}: ":::" closes nothing`);
      md.push(lines[i]);
      continue;
    }
    flush();
    const [, type, title] = open;
    const end = lines.findIndex((l, j) => j > i && l.trim() === ':::');
    if (end < 0) throw new Error(`line ${i + 1}: ":::${type}" is not closed`);
    const inner = lines.slice(i + 1, end);
    if (inner.some((l) => l.startsWith(':::'))) throw new Error(`line ${i + 1}: ":::${type}" is not closed`);
    if (has(TEXT_BLOCKS, type)) out.push({ kind: 'text', type, title: title.trim(), text: inner.join('\n').trim() });
    else if (has(ROW_BLOCKS, type)) out.push({ kind: 'rows', type, title: title.trim(), rows: parseRows(inner) });
    else throw new Error(`line ${i + 1}: unknown block ":::${type}"`);
    i = end;
  }
  flush();
  return out;
}

export function parseStory(id: string, raw: string, countWords: (s: string) => number): Story {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw.replace(/\r\n/g, '\n'));
  if (!m) throw new Error(`${id}: no header`);
  const head: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    const kv = /^(\w+):\s*(.*)$/.exec(line);
    if (kv) head[kv[1]] = kv[2].trim();
  }
  for (const k of ['title', 'sub', 'set', 'topic', 'order', 'asOf']) if (!head[k]) throw new Error(`${id}: header has no ${k}`);
  if (!has(STORY_SETS, head.set)) throw new Error(`${id}: unknown set ${head.set}`);
  return {
    id,
    title: head.title,
    sub: head.sub,
    set: head.set,
    topic: head.topic,
    order: Number(head.order),
    asOf: head.asOf,
    parts: parseBody(m[2]),
    words: countWords(m[2].replace(/^:::[a-z]*/gm, '')),
  };
}

export const sortStories = (list: Story[]) =>
  [...list].sort((a, b) => STORY_SETS.indexOf(a.set) - STORY_SETS.indexOf(b.set) || a.order - b.order);
