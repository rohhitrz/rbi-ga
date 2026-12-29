/**
 * "Revise my mistakes" deck. Every wrong pick puts the question in the deck.
 * A question leaves after it is answered correctly on 2 different days (IST).
 * A new wrong pick resets its correct days.
 */
export interface MistakeEntry {
  /** Times answered wrong (all time). */
  w: number;
  /** IST dates (YYYY-MM-DD) with a correct answer since the last wrong pick. */
  ok: string[];
  /** IST date of the last wrong pick. */
  last: string;
}

export type MistakeMap = Record<string, MistakeEntry>;

export const DAYS_TO_CLEAR = 2;

export function recordResult(deck: MistakeMap, id: string, correct: boolean, today: string): MistakeMap {
  const cur = deck[id];
  if (!correct) {
    return { ...deck, [id]: { w: (cur?.w ?? 0) + 1, ok: [], last: today } };
  }
  if (!cur) return deck; // a correct answer on a question not in the deck changes nothing
  // Only one correct answer per day counts, so the two must be on different days.
  if (cur.ok.includes(today)) return deck;
  const ok = [...cur.ok, today];
  if (ok.length >= DAYS_TO_CLEAR) {
    const next = { ...deck };
    delete next[id];
    return next;
  }
  return { ...deck, [id]: { ...cur, ok } };
}
