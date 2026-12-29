/** Exam-pace countdown for mixed practice. Pure helpers so they can be tested. */
export const SECONDS_PER_QUESTION = 36;

export interface TimerState {
  /** Total time allowed, in seconds. */
  limit: number;
  /** Milliseconds used before the current run. */
  used: number;
  /** Epoch ms when the current run started; null when paused. */
  since: number | null;
}

export function startTimer(questions: number, now: number): TimerState {
  return { limit: questions * SECONDS_PER_QUESTION, used: 0, since: now };
}

export function usedMs(t: TimerState, now: number): number {
  return t.used + (t.since === null ? 0 : Math.max(0, now - t.since));
}

/** Whole seconds left (never below 0). */
export function remainingSec(t: TimerState, now: number): number {
  return Math.max(0, Math.ceil(t.limit - usedMs(t, now) / 1000));
}

export function pauseTimer(t: TimerState, now: number): TimerState {
  if (t.since === null) return t;
  return { ...t, used: usedMs(t, now), since: null };
}

export function resumeTimer(t: TimerState, now: number): TimerState {
  if (t.since !== null) return t;
  return { ...t, since: now };
}

/** 754 -> "12:34" */
export function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
