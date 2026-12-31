import type { ReactNode } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { PeekCopyLink } from "@/components/peek/PeekCopyLink";
import { PeekOpenTracker } from "@/components/peek/PeekOpenTracker";
import { PeekScreen } from "@/components/peek/PeekScreen";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { resolvePeekShareUrl } from "@/lib/peek-link";
import { getProductScreen } from "@/lib/product-screens";
import { siteOrigin } from "@/lib/site-origin";
import { buildProductJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { cn } from "@/lib/utils";
import "@/components/peek/peek.css";

const STAGES = ["Prototype", "In Development", "Beta"] as const;

interface PeekPageProps {
  projectId: string;
  line: string;
  state: string;
  openLabel?: string;
  fontClassName?: string;
  example?: ReactNode;
  afterDoor?: ReactNode;
  children: ReactNode;
}

export async function PeekPage({
  projectId,
  line,
  state,
  openLabel = "Open it",
  fontClassName,
  example,
  afterDoor,
  children,
}: PeekPageProps) {
  const index = HOME_PROJECTS.findIndex((project) => project.id === projectId);
  const project = HOME_PROJECTS[index];
  if (!project) throw new Error(`PeekPage: unknown project "${projectId}"`);
  const next = HOME_PROJECTS[(index + 1) % HOME_PROJECTS.length];
  const screen = getProductScreen(projectId);
  const origin = siteOrigin();
  const host = origin ? null : (await headers()).get("host");
  const shareUrl = resolvePeekShareUrl(
    project.href,
    process.env.NEXT_PUBLIC_SITE_ORIGIN,
    host,
  );

  return (
    <div className={cn("peek", `peek--${project.id}`, fontClassName)}>
      <PeekOpenTracker projectId={project.id} />
      {origin !== null ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildProductJsonLd(project, origin)),
          }}
        />
      ) : null}
      <section id="example" className="peek-stage" aria-labelledby="peek-name">
        <header className="peek-title">
          <h1 id="peek-name" className="peek-name">
            {project.name}
          </h1>
          <p className="peek-line">{line}</p>
        </header>
        <div className="peek-scene">{children}</div>
        <div className="peek-door">
          {project.live ? (
            <a
              href={project.live}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${openLabel} (opens in a new tab)`}
              className="peek-button"
            >
              {openLabel} <span aria-hidden>↗</span>
            </a>
          ) : (
            <Link
              href={`/#contact?interest=${project.id}`}
              className="peek-button"
            >
              Ask for an early look <span aria-hidden>→</span>
            </Link>
          )}
          <p className="peek-state">{state}</p>
          <PeekCopyLink projectId={project.id} shareUrl={shareUrl} />
        </div>
      </section>
      {example ? <div className="peek-example">{example}</div> : null}

      {afterDoor ? (
        example ? null : (
          <div className="px-[clamp(20px,5vw,80px)]">
            <div className="mx-auto w-full max-w-[1180px]">{afterDoor}</div>
          </div>
        )
      ) : null}

      {screen ? (
        <PeekScreen projectId={project.id} screen={screen}>
          <ol className="peek-track" aria-label="Where it is">
            {STAGES.map((stage) => (
              <li
                key={stage}
                aria-current={stage === project.status ? "step" : undefined}
              >
                {stage === "In Development" ? "In development" : stage}
              </li>
            ))}
          </ol>
        </PeekScreen>
      ) : null}

      <Link
        href={next.href}
        className={cn("peek-next", `peek--${next.id}`)}
        aria-label={`Next: ${next.name}`}
      >
        <span className="peek-next__label">Next</span>
        <span className="peek-next__name">{next.name}</span>
        <span aria-hidden className="peek-next__arrow">
          →
        </span>
      </Link>
    </div>
  );
}
