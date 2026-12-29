/** Reading-time helpers. Reading speed: 200 words per minute. */
export const WPM = 200;

/** Count words in markdown, ignoring table pipes, rule lines, heading marks and emphasis. */
export function countWords(md: string): number {
  const plain = md
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, ' ') // table delimiter rows
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[|#*_`>~]/g, ' ');
  return plain.split(/\s+/).filter((w) => /[\p{L}\p{N}₹%]/u.test(w)).length;
}

/** Minutes to read, rounded, at least 1 when there is any text. */
export function readingMinutes(words: number): number {
  if (words <= 0) return 0;
  return Math.max(1, Math.round(words / WPM));
}

/** "45 min" or "2 h 5 min" (non-breaking spaces so it never splits). */
export function formatMinutes(min: number): string {
  const nb = '\u00A0';
  if (min < 60) return `${min}${nb}min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}${nb}h ${m}${nb}min` : `${h}${nb}h`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
