"use client";

import { useEffect, useRef, useState } from "react";

interface FilmProps {
  src: string;
  label: string;
  caption?: string;
}

export default function Film({ src, label, caption }: FilmProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const stoppedByReader = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    stoppedByReader.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) video.pause();
        else if (!stoppedByReader.current) video.play().catch(() => {});
      },
      { threshold: 0.35 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  function toggle() {
    const video = ref.current;
    if (!video) return;
    stoppedByReader.current = !video.paused;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  return (
    <figure className="not-prose my-10">
      <div className="relative overflow-hidden rounded-2xl">
        <video
          ref={ref}
          src={`${src}.mp4`}
          poster={`${src}.jpg`}
          width={1200}
          height={900}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={label}
          className="block h-auto w-full"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause animation" : "Play animation"}
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/50"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d={playing ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M8 5v14l11-7z"} />
          </svg>
        </button>
      </div>
      {caption && <figcaption className="mt-3 text-sm text-zinc-500">{caption}</figcaption>}
    </figure>
  );
}
