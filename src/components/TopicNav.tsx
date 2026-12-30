import { useEffect, useRef } from 'react';
import { TOPIC_NUM, TOPIC_ORDER } from '../data';
import { href, type TopicTab } from '../lib/router';
import { memory, readStore, useStore } from '../lib/store';

/** The tab open on the topic page, so the top bar's topic list links to the same part of another topic. */
export const topicTabStore = memory<TopicTab>('notes');

const TAB_WORD: Record<TopicTab, string> = { crash: 'Crash course', notes: 'Notes', questions: 'Questions' };

/** The 14 topics, numbered, with a tick for the part shown (crash course or notes read). */
export function TopicList({ current, tab, onPick }: { current?: string; tab: TopicTab; onPick?: () => void }) {
  const read = useStore(readStore);
  return (
    <ol className="topic-pick">
      {TOPIC_ORDER.map((t, i) => {
        const done = tab === 'crash' ? read[t.id]?.cc : tab === 'notes' ? read[t.id]?.notes : read[t.id]?.notes;
        return (
          <li key={t.id}>
            <a
              href={href.tab(t.id, tab)}
              aria-current={t.id === current ? 'page' : undefined}
              className={t.id === current ? 'current' : undefined}
              onClick={onPick}
            >
              <span className="tp-num num">{i + 1}.</span>
              <span className="tp-title">{t.title}</span>
              {done && (
                <span className="tp-tick" aria-label={`${TAB_WORD[tab]} read`}>
                  ✓
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/** Top bar title on a topic page: "Topic 3 of 14" opens the list, with the topic's name under it. */
export function TopicPicker({ id, title }: { id: string; title: string }) {
  const tab = useStore(topicTabStore);
  const ref = useRef<HTMLDetailsElement>(null);
  const num = TOPIC_NUM.get(id) ?? 0;
  // Close on a tap outside or Escape.
  useEffect(() => {
    const close = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== 'Escape') return;
        d.open = false;
        d.querySelector('summary')?.focus();
      } else if (!d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  return (
    <details className="topic-picker" ref={ref}>
      <summary aria-label={`Topic ${num} of ${TOPIC_ORDER.length}: ${title}. Open the list of topics.`}>
        <span className="tpk-num num">
          Topic {num} of {TOPIC_ORDER.length}
          <span aria-hidden="true"> ▾</span>
        </span>
        <span className="tpk-title">{title}</span>
      </summary>
      <div className="tpk-pop">
        <p className="tpk-head small muted">{TAB_WORD[tab]}: all topics</p>
        <TopicList
          current={id}
          tab={tab}
          onPick={() => {
            if (ref.current) ref.current.open = false;
          }}
        />
        <p className="tpk-foot small">
          <a href={href.topics()}>Topics page</a>
          <a href={href.summary()}>All crash course points on one page</a>
        </p>
      </div>
    </details>
  );
}
