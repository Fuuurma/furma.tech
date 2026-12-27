import type { Metadata } from "next";
import Link from "next/link";
import { ProjectFilm } from "@/components/ui/project/ProjectFilm";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { ShowcaseCircuit } from "@/components/showcase/ShowcaseCircuit";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { PROJECT_HERO_MAP } from "@/lib/project-heroes";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { portfolioExampleFor } from "@/lib/portfolio-examples";
import { getOgImageUrl } from "@/lib/metadata";
import {
  CURRENT_SHOWCASE,
  buildShowcaseItems,
  showcaseFilmSummaryId,
} from "@/lib/showcase-films";

const SHOWCASE_ITEMS = buildShowcaseItems(HOME_PROJECTS, portfolioExampleFor);

export const metadata: Metadata = {
  alternates: { canonical: "/showcase" },
  title: "Showcase — Furma.tech",
  description:
    "The current catalogue: a short film for each product that has one, and a door to the case page's tryable example for every product.",
  openGraph: {
    title: "Showcase — Furma.tech",
    description:
      "The current catalogue: a short film for each product that has one, and a door to the case page's tryable example for every product.",
    images: [
      getOgImageUrl({
        title: "Showcase",
        subtitle: "Recorded product films.",
        variant: "route" as "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Showcase — Furma.tech",
    description:
      "The current catalogue: a short film for each product that has one, and a door to the case page's tryable example for every product.",
    images: [
      getOgImageUrl({
        title: "Showcase",
        subtitle: "Recorded product films.",
        variant: "route" as "product",
      }),
    ],
  },
};

export default function ShowcasePage() {
  return (
    <div className="portfolio-list-page">
      <section className="portfolio-list-page__intro" aria-labelledby="showcase-title">
        <div className="max-w-[1280px] mx-auto px-6 md:px-12 py-10 md:py-14">
          <div className="grid grid-cols-12 gap-6">
            <ScrollReveal className="col-span-12 md:col-span-2" delay={0}>
              <p className="plastic-label">Showcase</p>
              <p className="plastic-label mt-4">
                {SHOWCASE_ITEMS.length} products ·{" "}
                {CURRENT_SHOWCASE.map((entry) => entry.name).join(", ")} on film
              </p>
            </ScrollReveal>
            <div className="col-span-12 md:col-span-8 md:col-start-4 lg:col-start-5">
              <SplitReveal
                as="h1"
                id="showcase-title"
                text="Current work, in motion"
                className="portfolio-list-page__title block"
                delay={80}
              />
              <ScrollReveal delay={280}>
                <p className="plastic-paragraph text-foreground/65 max-w-lg mt-4">
                  The current catalogue: a short film for each product that
                  has one, and a door to the case page&apos;s tryable example
                  for every product. Where a film shows example numbers,
                  they are illustrative.
                </p>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      <ShowcaseCircuit />

      <section aria-label="Products">
        <ul className="max-w-[1280px] mx-auto px-6 md:px-12 py-10 md:py-14 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-14 list-none m-0">
          {SHOWCASE_ITEMS.map((item, i) => {
            const summaryId = item.film
              ? showcaseFilmSummaryId(item.film)
              : undefined;
            const HeroVisual = PROJECT_HERO_MAP[item.id];
            return (
              <li key={item.id} className="min-w-0">
                {item.film ? (
                  <ProjectFilm
                    film={item.film}
                    caption={`${item.kind} · ${item.status}`}
                    summaryId={summaryId}
                  />
                ) : HeroVisual ? (
                  <figure className="m-0 w-full">
                    <div className="aspect-video w-full overflow-hidden bg-foreground/[0.04]">
                      <HeroVisual className="h-full w-full object-contain" />
                    </div>
                    <figcaption className="mt-2">
                      <span className="block plastic-label opacity-80">
                        Concept visual — no film yet
                      </span>
                    </figcaption>
                  </figure>
                ) : null}
                <div className="mt-5 grid grid-cols-[2.5rem_1fr] gap-x-3 gap-y-2 items-baseline">
                  <span className="plastic-label tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h2 className="font-sans text-[22px] font-semibold tracking-tight">
                    {item.name}
                  </h2>
                  <p
                    id={summaryId}
                    className="col-start-2 font-mono text-small leading-relaxed text-foreground/60 max-w-[52ch]"
                  >
                    {item.line}
                  </p>
                  {item.href ? (
                    <Link
                      href={item.href}
                      aria-label={`Case study: ${item.name}`}
                      className="col-start-2 plastic-label hover:text-foreground motion-link-subtle"
                    >
                      Case study <span aria-hidden>→</span>
                    </Link>
                  ) : null}
                  {item.example ? (
                    <Link
                      href={item.example.href}
                      aria-label={`Example: ${item.name} — ${item.example.action}`}
                      className="col-start-2 plastic-label hover:text-foreground motion-link-subtle"
                    >
                      {item.example.action} <span aria-hidden>→</span>
                    </Link>
                  ) : null}
                  {item.tryHref ? (
                    <Link
                      href={item.tryHref}
                      aria-label={`Try the example: ${item.name}`}
                      className="col-start-2 plastic-label hover:text-foreground motion-link-subtle"
                    >
                      Try the example <span aria-hidden>→</span>
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
