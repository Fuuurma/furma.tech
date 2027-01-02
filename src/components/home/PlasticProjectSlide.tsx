import { PrintedPicture } from "@/components/home/PrintedPicture";
import { SlideReveal } from "@/components/motion/SlideReveal";
import { TravelLink } from "@/components/motion/TravelLink";
import type { HomeProject } from "@/lib/home-projects";
import { portfolioExampleFor } from "@/lib/portfolio-examples";
import { getProductScreen } from "@/lib/product-screens";
import { cn } from "@/lib/utils";

interface PlasticProjectSlideProps {
  project: HomeProject;
  index: number;
  total: number;
  isActive?: boolean;
}

function TryDoor({ project }: { project: HomeProject }) {
  const example = portfolioExampleFor(project.id);
  if (!example) return null;
  return (
    <a
      href={example.href}
      className="plastic-label motion-link-subtle hover:text-foreground"
    >
      Try: {example.action}
    </a>
  );
}

function ProjectActions({
  project,
  className,
}: {
  project: HomeProject;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-4 md:gap-6", className)}>
      {project.live ? (
        <>
          <a
            href={project.live}
            target="_blank"
            rel="noopener noreferrer"
            className="plastic-cta"
          >
            Open it
            <span aria-hidden>↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <TravelLink
            href={project.href}
            within=".ink-stage"
            className="plastic-label motion-link-subtle hover:text-foreground"
          >
            View project
          </TravelLink>
        </>
      ) : (
        <TravelLink
          href={project.href}
          within=".ink-stage"
          className="plastic-cta"
        >
          View project
          <span aria-hidden>→</span>
        </TravelLink>
      )}
      <TryDoor project={project} />
    </div>
  );
}

function ProjectCopy({ project }: { project: HomeProject }) {
  return (
    <div className="ink-stage__copy">
      <h2 className="ink-stage__name">
        <span data-carry="product-name">{project.name}</span>
      </h2>
      <p className="ink-stage__line">{project.description}</p>
      <ProjectActions project={project} />
    </div>
  );
}

export function PlasticProjectSlide({
  project,
  index,
  total,
  isActive = false,
}: PlasticProjectSlideProps) {
  const screen = getProductScreen(project.id);
  const side = index % 2 === 0 ? "left" : "right";
  return (
    <article className="ink-stage" data-ink-side={side}>
      <div className="ink-stage__stand" data-ink-stand aria-hidden="true" />
      <SlideReveal isActive={isActive} className="ink-stage__words" delay={0.18}>
        <p className="plastic-label">
          <span className="sr-only">
            Project {index + 1} of {total}:{" "}
          </span>
          {project.category} · {project.status}
        </p>
        <ProjectCopy project={project} />
      </SlideReveal>
      {screen ? (
        <figure className="ink-stage__picture">
          <PrintedPicture
            projectId={project.id}
            screen={screen}
            isActive={isActive}
            from={side}
          />
          <figcaption className="sr-only">Product screen</figcaption>
        </figure>
      ) : null}
    </article>
  );
}
