import { useEffect, useRef, useState } from 'react';
import { VIDEOS, videoFile, videoLength, videoPoster, type Video } from '../videos';
import { markWatched, useStore, watchedStore } from '../lib/store';

/** A video row. Nothing but a small still loads until it is tapped; then the player opens in its place. */
function VideoItem({ v, open, onOpen, onEnd }: { v: Video; open: boolean; onOpen: () => void; onEnd?: () => void }) {
  const watched = useStore(watchedStore).includes(v.id);
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (open) player.current?.focus({ preventScroll: true });
  }, [open]);
  return (
    <li className={open ? 'video open' : 'video'}>
      {open ? (
        <>
          <video
            ref={player}
            controls
            autoPlay
            playsInline
            preload="metadata"
            poster={videoPoster(v)}
            src={videoFile(v)}
            aria-label={v.title}
            onPlay={(e) => {
              const me = e.currentTarget;
              document.querySelectorAll('video').forEach((o) => o !== me && o.pause());
            }}
            onEnded={() => {
              markWatched(v.id);
              onEnd?.();
            }}
          >
            Your browser can't play this video. <a href={videoFile(v)}>Download it</a>
          </video>
          <p className="video-now">
            <span className="num">{v.num}.</span> {v.title}
          </p>
        </>
      ) : (
        <button type="button" className="video-row" onClick={onOpen}>
          <span className="video-thumb">
            <img src={videoPoster(v)} alt="" width={160} height={90} loading="lazy" decoding="async" />
            <span className="video-play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18">
                <path d="M8 5v14l11-7z" fill="currentColor" />
              </svg>
            </span>
          </span>
          <span className="video-text">
            <span className="video-title">
              <span className="num">{v.num}.</span> {v.title}
            </span>
            <span className="video-sub">{v.sub}</span>
            <span className="video-meta num">
              <span className="sr-only">Length </span>
              {videoLength(v.secs)}
              {watched && ', watched ✓'}
            </span>
          </span>
        </button>
      )}
    </li>
  );
}

/** A list of videos; only one player is open at a time. When one ends, the next is offered. */
export function VideoList({ videos }: { videos: Video[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [ended, setEnded] = useState<string | null>(null);
  if (!videos.length) return null;
  const next = ended ? videos[videos.findIndex((v) => v.id === ended) + 1] : undefined;
  return (
    <ul className="videos">
      {videos.map((v) => (
        <VideoItem
          key={v.id}
          v={v}
          open={open === v.id}
          onOpen={() => {
            setEnded(null);
            setOpen(v.id);
          }}
          onEnd={() => setEnded(v.id)}
        />
      ))}
      {next && open === ended && (
        <li className="video-next">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEnded(null);
              setOpen(next.id);
            }}
          >
            Next video: {next.title}
          </button>
        </li>
      )}
    </ul>
  );
}

export const HAS_VIDEOS = VIDEOS.length > 0;
