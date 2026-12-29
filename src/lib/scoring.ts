import type { AnswerMap, Mcq } from '../types';

export const NEGATIVE = 1 / 3;

export interface Score {
  total: number;
  correct: number;
  wrong: number;
  /** Answered by choosing an option (correct + wrong). */
  attempted: number;
  /** Revealed with "Show answer" without choosing. */
  peeked: number;
  /** Not touched at all. */
  unseen: number;
  /** Seen = attempted + peeked. */
  seen: number;
  /** correct - wrong/3, rounded to 2 decimals. */
  net: number;
}

export function netScore(correct: number, wrong: number): number {
  return Math.round((correct - wrong * NEGATIVE) * 100) / 100;
}

export function score(mcqs: Pick<Mcq, 'id' | 'answer'>[], answers: AnswerMap): Score {
  let correct = 0;
  let wrong = 0;
  let peeked = 0;
  for (const m of mcqs) {
    const a = answers[m.id];
    if (!a) continue;
    if (typeof a.c === 'number') {
      if (a.c === m.answer) correct++;
      else wrong++;
    } else if (a.r) {
      peeked++;
    }
  }
  const attempted = correct + wrong;
  const seen = attempted + peeked;
  return {
    total: mcqs.length,
    correct,
    wrong,
    attempted,
    peeked,
    seen,
    unseen: mcqs.length - seen,
    net: netScore(correct, wrong),
  };
}

export function formatNet(n: number): string {
  const s = n.toFixed(2).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}
