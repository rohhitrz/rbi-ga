import { describe, expect, it } from 'vitest';
import { DAYS_TO_CLEAR, recordResult, type MistakeMap } from '../lib/mistakes';
import { formatClock, pauseTimer, remainingSec, resumeTimer, SECONDS_PER_QUESTION, startTimer } from '../lib/timer';
import { countWords, formatMinutes, readingMinutes } from '../lib/reading';
import { practicePool } from '../lib/practice';
import type { Mcq, QuizItem } from '../types';

describe('mistakes deck', () => {
  it('adds a question on a wrong pick and ignores right answers to questions not in the deck', () => {
    let d: MistakeMap = {};
    d = recordResult(d, 'q1', true, '2026-12-29');
    expect(d).toEqual({});
    d = recordResult(d, 'q1', false, '2026-12-29');
    expect(d.q1).toEqual({ w: 1, ok: [], last: '2026-12-29' });
  });

  it('leaves the deck after right answers on 2 different days, not 2 on one day', () => {
    let d: MistakeMap = recordResult({}, 'q1', false, '2026-12-29');
    d = recordResult(d, 'q1', true, '2026-12-29');
    d = recordResult(d, 'q1', true, '2026-12-29');
    expect(d.q1.ok).toEqual(['2026-12-29']);
    d = recordResult(d, 'q1', true, '2026-12-30');
    expect(d.q1).toBeUndefined();
    expect(DAYS_TO_CLEAR).toBe(2);
  });

  it('a new wrong pick resets the right days', () => {
    let d: MistakeMap = recordResult({}, 'q1', false, '2026-12-28');
    d = recordResult(d, 'q1', true, '2026-12-29');
    d = recordResult(d, 'q1', false, '2026-12-30');
    expect(d.q1).toEqual({ w: 2, ok: [], last: '2026-12-30' });
    d = recordResult(d, 'q1', true, '2026-12-31');
    expect(d.q1.ok).toEqual(['2026-12-31']);
  });

  it('returns the same object when nothing changes (no needless writes)', () => {
    const d: MistakeMap = recordResult({}, 'q1', false, '2026-12-29');
    expect(recordResult(d, 'q2', true, '2026-12-29')).toBe(d);
  });
});

describe('exam-pace timer', () => {
  it('gives 36 seconds a question and counts down', () => {
    const t = startTimer(50, 1_000_000);
    expect(SECONDS_PER_QUESTION).toBe(36);
    expect(t.limit).toBe(1800);
    expect(remainingSec(t, 1_000_000)).toBe(1800);
    expect(remainingSec(t, 1_000_000 + 60_500)).toBe(1740);
    expect(remainingSec(t, 1_000_000 + 9_999_999)).toBe(0);
  });

  it('stops while paused and continues after resume', () => {
    let t = startTimer(10, 0);
    t = pauseTimer(t, 100_000); // 100 s used
    expect(remainingSec(t, 500_000)).toBe(260);
    t = resumeTimer(t, 500_000);
    expect(remainingSec(t, 510_000)).toBe(250);
    expect(pauseTimer(pauseTimer(t, 520_000), 999_999)).toEqual(pauseTimer(t, 520_000));
  });

  it('formats the clock', () => {
    expect(formatClock(1800)).toBe('30:00');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(0)).toBe('0:00');
  });
});

describe('reading time', () => {
  it('counts words in markdown, not table syntax', () => {
    expect(countWords('## Repo rate\n\nThe **repo rate** is 5.25%.')).toBe(7);
    expect(countWords('| A | B |\n|---|---|\n| one | two |')).toBe(4);
    expect(countWords('')).toBe(0);
  });

  it('rounds words / 200 to minutes, at least 1', () => {
    expect(readingMinutes(0)).toBe(0);
    expect(readingMinutes(50)).toBe(1);
    expect(readingMinutes(1100)).toBe(6);
    expect(readingMinutes(1300)).toBe(7);
  });

  it('formats minutes and hours with non-breaking spaces', () => {
    expect(formatMinutes(12)).toBe('12\u00A0min');
    expect(formatMinutes(60)).toBe('1\u00A0h');
    expect(formatMinutes(125)).toBe('2\u00A0h 5\u00A0min');
  });
});

describe('mixed practice pool', () => {
  const mk = (id: string, topicId: string, level: Mcq['level']): QuizItem => ({
    topicId,
    topicTitle: topicId,
    mcq: { id, q: 'q', options: ['a', 'b'], answer: 0, explain: '', level },
  });
  const items = [mk('1', 'a', 'core'), mk('2', 'a', 'extra'), mk('3', 'b', 'core'), mk('4', 'c', 'core')];

  it('is core only by default and adds extra when asked', () => {
    expect(practicePool(items, new Set(['a', 'b']), false).map((i) => i.mcq.id)).toEqual(['1', '3']);
    expect(practicePool(items, new Set(['a', 'b']), true).map((i) => i.mcq.id)).toEqual(['1', '2', '3']);
    expect(practicePool(items, new Set(), true)).toEqual([]);
  });
});
