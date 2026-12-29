import type { ReactNode } from "react";
import { showcaseFilmSummaryId, type ShowcaseFilm } from "@/lib/showcase-films";
import { cn } from "@/lib/utils";

interface ProjectFilmProps {
  film: ShowcaseFilm;
  className?: string;
  caption?: ReactNode;
  /** Id of a summary the caller renders itself; the video names that one. */
  summaryId?: string;
}

/**
 * Muted showcase film behind native controls: the visitor starts it, seeks
 * and replays, and it plays once per start. The film's summary is its text
 * alternative: the figcaption carries it, aria-describedby names it.
 */
export function ProjectFilm({
  film,
  className,
  caption = "Motion showcase — illustrative, not a product screenshot",
  summaryId,
}: ProjectFilmProps) {
  const ownSummaryId = showcaseFilmSummaryId(film);
  const describedBy = summaryId ?? ownSummaryId;

  return (
    <figure className="m-0 w-full">
      <video
        className={cn("block w-full aspect-video bg-foreground/[0.04]", className)}
        poster={film.poster}
        aria-label={film.label}
        aria-describedby={describedBy}
        controls
        muted
        playsInline
        preload="none"
      >
        <source src={film.mp4} type="video/mp4" />
      </video>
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
