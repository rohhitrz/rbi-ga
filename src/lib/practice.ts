import { isCore } from '../content';
import type { QuizItem } from '../types';

/** Questions a mixed set may draw from: picked topics, must-do only unless extra is included. */
export function practicePool(items: QuizItem[], topicsOn: Set<string>, includeExtra: boolean): QuizItem[] {
  return items.filter((i) => topicsOn.has(i.topicId) && (includeExtra || isCore(i.mcq)));
}
