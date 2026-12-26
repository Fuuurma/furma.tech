"use client";

import { Fragment, useEffect, useRef } from "react";
import Link from "next/link";
import { HOME_PROJECTS, latestChangeByProjectId } from "@/lib/home-projects";
import { FitCheck } from "@/components/portfolio/FitCheck";
import { PortfolioExamplesNav } from "@/components/portfolio/PortfolioExamples";
import { PortfolioHero } from "@/components/portfolio/PortfolioHero";
import { PortfolioListItem } from "@/components/portfolio/PortfolioListItem";
import { ProductCompare } from "@/components/portfolio/ProductCompare";
import { TryPacket } from "@/components/portfolio/TryPacket";
import { TryShortlistLink } from "@/components/portfolio/TryShortlistLink";
import { FilmGrain } from "@/components/motion/FilmGrain";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { StudioWaterFooter } from "@/components/studio/StudioWaterFooter";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatChangeDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const monthLabel = MONTHS[month - 1];
  if (!year || !monthLabel || !day) return iso;
  return `${day} ${monthLabel} ${year}`;
}

export function PortfolioListView() {
  const itemsRef = useRef<HTMLUListElement>(null);
  const latestChanges = latestChangeByProjectId(HOME_PROJECTS);

  /* The rows take hover only once the reader's pointer has moved. A cursor
     resting over the list on load must not open a row nobody chose. */
  useEffect(() => {
    const arm = () => {
      itemsRef.current?.setAttribute("data-armed", "");
      window.removeEventListener("pointermove", arm);
    };
    window.addEventListener("pointermove", arm, { passive: true });
    return () => window.removeEventListener("pointermove", arm);
  }, []);

  return (
    <div className="portfolio-list-page">
      <PortfolioHero />

      <section className="portfolio-list-page__list" aria-label="Project list">
        <FilmGrain className="portfolio-list-page__grain" />
        <ul ref={itemsRef} className="portfolio-list-page__items">
          {HOME_PROJECTS.map((project, i) => {
            const change = latestChanges.get(project.id);
            return (
              <Fragment key={project.id}>
                <PortfolioListItem
                  project={project}
                  index={i}
                  itemIndex={i}
                />
                {change ? (
                  <li className="portfolio-list-page__latest-change px-6 pb-5 md:px-12 md:pb-6">
                    <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/55">
                      <span>Latest change</span>
                      <time dateTime={change.date}>{formatChangeDate(change.date)}</time>
                      <a
                        href={change.proof}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1 underline decoration-foreground/25 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground/60 focus-visible:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                      >
                        <span>{change.label}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    </p>
                  </li>
                ) : null}
              </Fragment>
            );
          })}
        </ul>
        <FitCheck />
        <PortfolioExamplesNav />
        <TryPacket />
        <TryShortlistLink />
      </section>

      <ProductCompare />

      <section
        className="portfolio-list-page__outro border-t border-foreground/10 bg-background"
        aria-labelledby="portfolio-outro-title"
      >
        <div className="max-w-[1280px] mx-auto px-6 md:px-12 py-16 md:py-20">
          <div className="grid grid-cols-12 gap-x-0 gap-y-8 md:gap-x-8">
            <ScrollReveal className="col-span-12 md:col-span-2">
              <p className="plastic-label">Contact</p>
            </ScrollReveal>
            <div className="col-span-12 md:col-span-8 md:col-start-4 lg:col-start-5">
              <ScrollReveal delay={100}>
                <SplitReveal
                  as="h2"
                  id="portfolio-outro-title"
                  text="Let's build together."
                  className="plastic-headline block mb-6"
                  delay={120}
                />
              </ScrollReveal>
              <ScrollReveal delay={220}>
                <div className="flex flex-wrap gap-6">
                  <Link href="/#contact" className="plastic-cta motion-link">
                    Get in touch
                    <span aria-hidden>→</span>
                  </Link>
                  <Link
                    href="/"
                    className="plastic-label hover:text-foreground motion-link-subtle"
                  >
                    Back to home
                  </Link>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      <StudioWaterFooter />
    </div>
  );
}
