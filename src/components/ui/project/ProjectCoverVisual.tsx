import { ProjectFilm } from "@/components/ui/project/ProjectFilm";
import { ALL_PROJECT_HERO_MAP } from "@/lib/archived-project-heroes";
import { getProductScreen } from "@/lib/product-screens";
import { getShowcaseFilm } from "@/lib/showcase-films";
import { cn } from "@/lib/utils";

interface ProjectCoverVisualProps {
  projectId: string;
  className?: string;
}

/**
 * Case-page cover: real screen, then showcase film, else the shared
 * cover mock for the project, advertised or archived.
 */
export function ProjectCoverVisual({
  projectId,
  className,
}: ProjectCoverVisualProps) {
  const screen = getProductScreen(projectId);
  if (screen) {
    return (
      <figure className="m-0">
        <img
          src={screen.src}
          alt={screen.alt}
          width={screen.width}
          height={screen.height}
          className={cn(
            "block w-full aspect-[1040/680] bg-foreground/[0.04] object-cover",
            className,
          )}
        />
        <figcaption className="plastic-label mt-2 opacity-80">
          Product screen
        </figcaption>
      </figure>
    );
  }

  const film = getShowcaseFilm(projectId);
  if (film) return <ProjectFilm film={film} className={className} />;

  const Hero = ALL_PROJECT_HERO_MAP[projectId];
  if (!Hero) {
    return (
      <div
        className={cn(
          "w-full max-w-lg aspect-[4/3] bg-foreground/[0.04]",
          className,
        )}
        aria-hidden
      />
    );
  }

  return (
    <figure className="m-0">
      <Hero
        className={cn(
          "w-full h-full max-h-[min(100%,420px)] object-contain",
          className,
        )}
      />
      <figcaption className="plastic-label mt-2 opacity-80">
        Concept visual — illustrative mock, not a product screenshot
      </figcaption>
    </figure>
  );
}
