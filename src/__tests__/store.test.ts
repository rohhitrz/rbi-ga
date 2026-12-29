import { describe, expect, it } from 'vitest';
import { answerStore, markedStore, mistakesStore, recordPick, toggleMarked } from '../lib/store';
import { storage } from '../lib/storage';

describe('answer store', () => {
  it('choosing an option reveals and locks the answer until hidden', () => {
    const s = answerStore('test-answers-1');
    expect(s.choose('q1', 2)).toBe(true);
    expect(s.value.get().q1).toEqual({ c: 2, r: true });
    expect(s.choose('q1', 4)).toBe(false); // locked: second tap does nothing
    expect(s.value.get().q1).toEqual({ c: 2, r: true });
    s.hide('q1');
    expect(s.value.get().q1).toBeUndefined();
    s.choose('q1', 4);
    expect(s.value.get().q1.c).toBe(4);
  });

  it('"Show answer" reveals without choosing, and is persisted', () => {
    const s = answerStore('test-answers-2');
    s.reveal('q9');
    expect(s.value.get().q9).toEqual({ r: true });
    s.choose('q9', 0);
    expect(s.value.get().q9).toEqual({ r: true }); // already revealed
    expect(storage.get('test-answers-2', {})).toEqual({ q9: { r: true } });
  });

  it('clear removes only the given ids, or everything', () => {
    const s = answerStore('test-answers-3');
    s.choose('a', 0);
    s.choose('b', 1);
    s.choose('c', 2);
    s.clear(['a', 'b']);
    expect(Object.keys(s.value.get())).toEqual(['c']);
    s.clear();
    expect(s.value.get()).toEqual({});
  });

  it('notifies subscribers', () => {
    const s = answerStore('test-answers-4');
    let n = 0;
    const un = s.value.subscribe(() => n++);
    s.reveal('x');
    s.hide('x');
    un();
    s.reveal('y');
    expect(n).toBe(2);
  });

  it('records wrong picks in the mistakes deck (IST day)', () => {
    mistakesStore.set({});
    recordPick('m1', false, new Date('2026-12-29T20:00:00Z')); // already 30 Dec in India
    expect(mistakesStore.get().m1).toEqual({ w: 1, ok: [], last: '2026-12-30' });
    recordPick('m1', true, new Date('2026-12-30T06:00:00Z'));
    recordPick('m1', true, new Date('2026-12-31T06:00:00Z'));
    expect(mistakesStore.get().m1).toBeUndefined();
  });

  it('toggles marked questions', () => {
    markedStore.set([]);
    toggleMarked('q1');
    toggleMarked('q2');
    toggleMarked('q1');
    expect(markedStore.get()).toEqual(['q2']);
  });
});
