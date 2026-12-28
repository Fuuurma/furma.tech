"use client";

import type { CSSProperties, ComponentType } from "react";
import { useState } from "react";
import Link from "next/link";
import type { HomeProject } from "@/lib/home-projects";
import { portfolioExampleFor } from "@/lib/portfolio-examples";
import { PROJECT_HERO_MAP } from "@/lib/project-heroes";
import { getProductScreen } from "@/lib/product-screens";
import {
  expandChildStyle,
  previewVisualStyle,
  rowIndexStyle,
} from "@/components/portfolio/portfolio-list-motion";
import { cn } from "@/lib/utils";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

interface PortfolioListItemProps {
  project: HomeProject;
  index: number;
  itemIndex: number;
}

function PreviewVisual({
  projectId,
  name,
  HeroVisual,
}: {
  projectId: string;
  name: string;
  HeroVisual: ComponentType<{ className?: string }> | undefined;
}) {
  const screen = getProductScreen(projectId);
  if (screen) {
    return (
      <span className="portfolio-list-page__preview-art">
        <img
          src={screen.src}
          alt={screen.alt}
          width={screen.width}
          height={screen.height}
          loading="lazy"
          decoding="async"
          className="portfolio-list-page__preview-visual"
        />
        <span className="plastic-label portfolio-list-page__preview-caption">
          Product screen
        </span>
      </span>
    );
  }
  if (!HeroVisual) {
    return (
      <span className="portfolio-list-page__preview-fallback">{name}</span>
    );
  }
  return (
    <span className="portfolio-list-page__preview-art">
      <HeroVisual className="portfolio-list-page__preview-visual" />
      <span className="plastic-label portfolio-list-page__preview-caption">
        Concept visual
      </span>
    </span>
  );
}

function StaticRowContent({
  project,
  index,
  expanded,
  HeroVisual,
}: {
  project: HomeProject;
  index: number;
  expanded: boolean;
  HeroVisual: ComponentType<{ className?: string }> | undefined;
}) {
  const indexLabel = String(index + 1).padStart(2, "0");

  return (
    <>
      <div className="portfolio-list-page__row-main">
        <span className="portfolio-list-page__index" aria-hidden="true">
          {indexLabel}
        </span>
        <span className="portfolio-list-page__name">{project.name}</span>
        <span className="portfolio-list-page__tags portfolio-list-page__tags--collapsed">
          {project.category}
          <span className="portfolio-list-page__tag-sep" aria-hidden>
            ·
          </span>
          {project.status}
        </span>
        <span className="portfolio-list-page__arrow" aria-hidden="true">
          →
        </span>
      </div>

      <div className="portfolio-list-page__mobile-meta">
        <span>{project.category}</span>
        <span className="portfolio-list-page__tag-sep" aria-hidden>
          ·
        </span>
        <span>{project.status}</span>
      </div>
      <p className="portfolio-list-page__mobile-desc">{project.description}</p>

      {/* A touch reader has no hover to reveal a picture with, so the picture is
          simply there, at a size a row can carry. */}
      <div className="portfolio-list-page__thumb" aria-hidden="true">
        <PreviewVisual projectId={project.id} name={project.name} HeroVisual={HeroVisual} />
      </div>

      <div className="portfolio-list-page__expand" aria-hidden={!expanded}>
        <div className="portfolio-list-page__expand-inner">
          <div className="portfolio-list-page__preview">
            <div className="portfolio-list-page__preview-frame">
              <PreviewVisual projectId={project.id} name={project.name} HeroVisual={HeroVisual} />
            </div>
          </div>
          <div className="portfolio-list-page__detail">
            <div className="portfolio-list-page__detail-meta">
              <span className="plastic-label">{project.category}</span>
              <span className="portfolio-list-page__status">
                {project.status}
              </span>
            </div>
            <p className="portfolio-list-page__description">
              {project.description}
            </p>
            <span className="portfolio-list-page__cta">
              View project
              <span>→</span>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

function AnimatedRowContent({
  project,
  index,
  expanded,
  HeroVisual,
}: {
  project: HomeProject;
  index: number;
  expanded: boolean;
  HeroVisual: ComponentType<{ className?: string }> | undefined;
}) {
  const indexLabel = String(index + 1).padStart(2, "0");

  return (
    <>
      <div className="portfolio-list-page__row-main">
        <span
          className="portfolio-list-page__index"
          style={rowIndexStyle(expanded)}
          aria-hidden="true"
        >
          {indexLabel}
        </span>
        <span className="portfolio-list-page__name">{project.name}</span>
        <span className="portfolio-list-page__tags portfolio-list-page__tags--collapsed">
          {project.category}
          <span className="portfolio-list-page__tag-sep" aria-hidden>
            ·
          </span>
          {project.status}
        </span>
        <span className="portfolio-list-page__arrow" aria-hidden="true">
          →
        </span>
      </div>

      <div className="portfolio-list-page__mobile-meta">
        <span>{project.category}</span>
        <span className="portfolio-list-page__tag-sep" aria-hidden>
          ·
        </span>
        <span>{project.status}</span>
      </div>
      <p className="portfolio-list-page__mobile-desc">{project.description}</p>

      {/* A touch reader has no hover to reveal a picture with, so the picture is
          simply there, at a size a row can carry. */}
      <div className="portfolio-list-page__thumb" aria-hidden="true">
        <PreviewVisual projectId={project.id} name={project.name} HeroVisual={HeroVisual} />
      </div>

      <div className="portfolio-list-page__expand" aria-hidden={!expanded}>
        <div className="portfolio-list-page__expand-inner">
          <div
            className="portfolio-list-page__preview"
            style={expandChildStyle(expanded, 0)}
          >
            <div
              className="portfolio-list-page__preview-frame"
              style={previewVisualStyle(expanded)}
            >
              <PreviewVisual projectId={project.id} name={project.name} HeroVisual={HeroVisual} />
            </div>
          </div>

          <div
            className="portfolio-list-page__detail"
            style={expandChildStyle(expanded, 1)}
          >
            <div className="portfolio-list-page__detail-meta">
              <span className="plastic-label">{project.category}</span>
              <span className="portfolio-list-page__status">
                {project.status}
              </span>
            </div>
            <p className="portfolio-list-page__description">
              {project.description}
            </p>
            <span className="portfolio-list-page__cta">
              View project
              <span>→</span>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

export function PortfolioListItem({
  project,
  index,
  itemIndex,
}: PortfolioListItemProps) {
  const reduceMotion = useStableReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const HeroVisual = PROJECT_HERO_MAP[project.id];
  const example = portfolioExampleFor(project.id);

  const open = () => setExpanded(true);
  const close = () => setExpanded(false);

  return (
    <li
      className={cn(
        "portfolio-list-page__item",
        expanded && "portfolio-list-page__item--expanded",
      )}
      style={{ "--item-index": itemIndex } as CSSProperties}
    >
      {/* A resting cursor is a hover without an event, so the row opens on
          the movement itself: the pointer need not leave and come back. */}
      <Link
        href={project.href}
        className={cn(
          "portfolio-list-page__row group",
          expanded && "portfolio-list-page__row--expanded",
        )}
        onPointerMove={open}
        onMouseEnter={open}
        onMouseLeave={close}
        onFocus={open}
        onBlur={close}
      >
        {reduceMotion ? (
          <StaticRowContent
            project={project}
            index={index}
            expanded={expanded}
            HeroVisual={HeroVisual}
          />
        ) : (
          <div className="portfolio-list-page__row-body">
            <AnimatedRowContent
              project={project}
              index={index}
              expanded={expanded}
              HeroVisual={HeroVisual}
            />
          </div>
        )}
      </Link>
      {example || project.live ? (
        <div
          className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-foreground/10 bg-background px-6 text-foreground md:px-12"
        >
          {example ? (
            <a
              href={example.href}
              aria-label={`Try the ${project.name} example`}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 font-mono text-meta text-foreground/70 underline-offset-4 hover:text-foreground hover:underline focus-visible:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                !reduceMotion && "transition-colors duration-200",
              )}
            >
              Try the example
              <span aria-hidden="true">→</span>
            </a>
          ) : null}
          {project.live ? (
            <a
              href={project.live}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${project.name} live beta (opens in a new tab)`}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 font-mono text-meta text-foreground/70 underline-offset-4 hover:text-foreground hover:underline focus-visible:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                !reduceMotion && "transition-colors duration-200",
              )}
            >
              Open live beta
              <span aria-hidden="true">↗</span>
            </a>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
