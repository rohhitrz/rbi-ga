import list from './videos.json';
import { TOPIC_NUM } from './data';

/** One Hinglish video. `for` is "crash" (Crash course), "terms" (Key terms), "forms" (Full forms), "asked" (Most asked) or a topic id. */
export interface Video {
  id: string;
  for: string;
  title: string;
  sub: string;
  /** Length in seconds. */
  secs: number;
  /** Place in the watching order: C1, C2... for the crash course, then 1, 2... for the rest. */
  num: string;
}

/** Watching order: crash course, key terms, then the topics 1 to 14, then full forms, then most asked. */
const place = (f: string) => (f === 'crash' ? -1 : f === 'terms' ? 0 : f === 'asked' ? 1001 : f === 'forms' ? 1000 : (TOPIC_NUM.get(f) ?? 999));

const CRASH = list.filter((v) => v.for === 'crash').length;

export const VIDEOS: Video[] = (list as Omit<Video, 'num'>[])
  .map((v, i) => ({ v, i }))
  .sort((a, b) => place(a.v.for) - place(b.v.for) || a.i - b.i)
  .map(({ v }, i) => ({ ...v, num: i < CRASH ? `C${i + 1}` : String(i + 1 - CRASH) }));

export const videosFor = (f: string) => VIDEOS.filter((v) => v.for === f);
export const videoFile = (v: Video) => `./videos/${v.id}.mp4`;
export const videoPoster = (v: Video) => `./videos/${v.id}.jpg`;
export const videoLength = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs) % 60).padStart(2, '0')}`;
export const videoMinutes = (vs: Video[]) => Math.round(vs.reduce((n, v) => n + v.secs, 0) / 60);
