import { describe, expect, it } from 'vitest';
import { formatNet, netScore, score } from '../lib/scoring';

const mcqs = [
  { id: 'a', answer: 0 },
  { id: 'b', answer: 1 },
  { id: 'c', answer: 2 },
  { id: 'd', answer: 3 },
  { id: 'e', answer: 4 },
  { id: 'f', answer: 0 },
];

describe('scoring with -1/3 negative marking', () => {
  it('net = correct - wrong/3', () => {
    expect(netScore(0, 0)).toBe(0);
    expect(netScore(3, 0)).toBe(3);
    expect(netScore(3, 3)).toBe(2);
    expect(netScore(1, 1)).toBe(0.67);
    expect(netScore(0, 2)).toBe(-0.67);
    expect(netScore(40, 6)).toBe(38);
  });

  it('counts correct, wrong, peeked and unseen', () => {
    const s = score(mcqs, {
      a: { c: 0, r: true }, // correct
      b: { c: 0, r: true }, // wrong
      c: { c: 2, r: true }, // correct
      d: { r: true }, // revealed only -> not attempted
      e: { c: 1, r: true }, // wrong
    });
    expect(s).toMatchObject({ total: 6, correct: 2, wrong: 2, attempted: 4, peeked: 1, seen: 5, unseen: 1 });
    expect(s.net).toBe(1.33);
  });

  it('ignores answers for questions not in the list', () => {
    const s = score(mcqs.slice(0, 1), { zzz: { c: 1, r: true } });
    expect(s.attempted).toBe(0);
    expect(s.unseen).toBe(1);
  });

  it('formats net scores without trailing zeros', () => {
    expect(formatNet(2)).toBe('2');
    expect(formatNet(1.33)).toBe('1.33');
    expect(formatNet(0.5)).toBe('0.5');
    expect(formatNet(-0.67)).toBe('-0.67');
    expect(formatNet(-0)).toBe('0');
  });
});
