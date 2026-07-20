"use client";

import { useRef, useState } from "react";

interface VideoPlayerProps {
  src: string;
  poster?: string;
  className?: string;
}

export function VideoPlayer({ src, poster, className = "" }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);

  if (error) {
    return (
      <div
        className={`flex items-center justify-center bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-500 text-sm ${className}`}
      >
        Failed to load video
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      src={src}
      poster={poster}
      controls
      className={`rounded-lg bg-black ${className}`}
      onError={() => setError(true)}
    />
  );
}
