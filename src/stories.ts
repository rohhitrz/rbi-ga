import { countWords, readingMinutes } from './lib/reading';
import { parseStory, sortStories, type Story, type StorySet } from './lib/story';

const files = import.meta.glob('../content/stories/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

/** Every story in reading order: crash course, new updates, then the topics. */
export const STORIES: Story[] = sortStories(
  Object.entries(files).map(([path, raw]) => parseStory(path.replace(/^.*\/|\.md$/g, ''), raw, countWords)),
);
/** Full forms taken apart word by word, with one line on what the thing is. By glossary id. */
export interface FormBreakdown {
  words: [string, string][];
  so: string;
}
const formFiles = import.meta.glob('../content/meta/full-forms.json', { eager: true, import: 'default' }) as Record<string, Record<string, FormBreakdown>>;
export const FORMS: Record<string, FormBreakdown> = Object.values(formFiles)[0] ?? {};

export const STORY_BY_ID = new Map(STORIES.map((s) => [s.id, s]));
export const storyMinutes = (s: Story) => readingMinutes(s.words);
export const storiesMinutes = (list: Story[]) => list.reduce((n, s) => n + storyMinutes(s), 0);
export const topicStory = (topicId: string) => STORIES.find((s) => s.set === 'topic' && s.topic === topicId);

export const SET_TITLE: Record<StorySet, string> = {
  crash: 'Start here: poori RBI ki kahani',
  updates: 'Naye niyam aur taaza khabar',
  topic: 'Topic by topic',
};
