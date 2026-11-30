"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { showcaseFilmSummaryId, type ShowcaseFilm } from "@/lib/showcase-films";
import { cn } from "@/lib/utils";

interface ProjectFilmProps {
  film: ShowcaseFilm;
  className?: string;
  caption?: string;
  /** Id of a summary the caller renders itself; the video names that one. */
  summaryId?: string;
}

/**
 * Muted, looping showcase film: plays only while on screen; reduced motion
 * keeps it on the poster and shows controls instead. The film's summary is
 * its text alternative: the figcaption carries it, aria-describedby names it.
 */
export function ProjectFilm({
  film,
  className,
  caption = "Motion showcase — illustrative, not a product screenshot",
  summaryId,
}: ProjectFilmProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(false);
  // The visitor's explicit pause: autoplay resumes only from the visibility effect, not this flag.
  const [userPaused, setUserPaused] = useState(false);
  const ownSummaryId = showcaseFilmSummaryId(film);
  const describedBy = summaryId ?? ownSummaryId;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (reduced) {
      video.pause();
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (userPaused) {
          video.pause();
          return;
        }
        if (entry?.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [reduced, userPaused]);

  return (
    <figure className="m-0 w-full">
      <div className="relative">
        <video
          ref={ref}
          className={cn("block w-full aspect-video bg-foreground/[0.04]", className)}
          poster={film.poster}
          aria-label={film.label}
          aria-describedby={describedBy}
          muted
          loop
          playsInline
          preload="metadata"
          controls={reduced}
        >
          <source src={film.mp4} type="video/mp4" />
        </video>
        {!reduced && (
          <button
            type="button"
            onClick={() => setUserPaused((v) => !v)}
            aria-pressed={userPaused}
            aria-label={userPaused ? "Play showcase video" : "Pause showcase video"}
            className="absolute bottom-2 right-2 flex size-11 items-center justify-center rounded-full border border-foreground/20 bg-background/80 text-foreground backdrop-blur transition-colors hover:bg-background"
          >
            {userPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
        )}
      </div>
      <figcaption className="mt-2">
        <span className="block plastic-label opacity-80">{caption}</span>
        {summaryId ? null : (
          <span
            id={ownSummaryId}
            className="block font-mono text-small leading-relaxed text-foreground/60 mt-1 max-w-[52ch]"
          >
            {film.summary}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
