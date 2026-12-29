export const EXAM_DATE = '2027-01-18'; // CBT, Monday

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-29" -> "29 Dec 2026" */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/** Today's calendar date in India (IST, UTC+5:30) as YYYY-MM-DD. */
export function istToday(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

/** Whole days from today (IST) to the exam date. 0 = exam day, negative = past. */
export function daysToExam(now: Date = new Date(), exam = EXAM_DATE): number {
  const a = Date.parse(istToday(now) + 'T00:00:00Z');
  const b = Date.parse(exam + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}
