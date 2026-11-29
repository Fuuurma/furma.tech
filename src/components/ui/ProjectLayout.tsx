import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { StaggerReveal } from "@/components/motion/StaggerReveal";
import { ProjectArchiveNotice } from "@/components/ui/project/ProjectArchiveNotice";
import { ProjectCTA } from "@/components/ui/project/ProjectCTA";
import { ProjectLive } from "@/components/ui/project/ProjectLive";
import { ProjectCoverVisual } from "@/components/ui/project/ProjectCoverVisual";
import { ProjectHero as ProjectHeroMotion } from "@/components/ui/project/ProjectHero";
import { ProjectLayoutFooter } from "@/components/ui/project/ProjectLayoutFooter";
import { ProjectSection } from "@/components/ui/project/ProjectSection";
import { ProjectSectionHeader } from "@/components/ui/project/ProjectSectionHeader";
import { cn } from "@/lib/utils";

interface ProjectLayoutProps {
  /** When the product is open to a stranger, the way in lives in the corner. */
  live?: { href: string; label: string };
  children: ReactNode;
}

export function ProjectLayout({ children, live }: ProjectLayoutProps) {
  return (
    <div className="portfolio-page min-h-screen bg-background text-foreground selection:bg-foreground selection:text-background">
      {children}
      {live && <ProjectLive href={live.href} label={live.label} />}
      <ProjectLayoutFooter />
    </div>
  );
}

interface ProjectHeroProps {
  label: string;
  title: string;
  description: string;
  status?: {
    label: string;
    variant: "live" | "beta" | "soon" | "roadmap" | "paused" | "archived";
  };
  children?: ReactNode;
  visual?: ReactNode;
  /** When set, renders the shared hero mock for this project id */
  projectId?: string;
}

export function ProjectHeroSection({
  label,
  title,
  description,
  status,
  children,
  visual,
  projectId,
}: ProjectHeroProps) {
  const cover =
    visual ??
    (projectId ? <ProjectCoverVisual projectId={projectId} /> : undefined);

  return (
    <ProjectHeroMotion
      label={label}
      title={title}
      description={description}
      visual={cover}
      statusBadge={
        status ? (
          <span className="plastic-label text-foreground">{status.label}</span>
        ) : undefined
      }
    >
      {children}
    </ProjectHeroMotion>
  );
}

/** @deprecated Use ProjectHeroSection — kept for existing imports */
export const ProjectHero = ProjectHeroSection;

export {
  ProjectSection,
  ProjectSectionHeader,
  ProjectCTA,
  ProjectCoverVisual,
  ProjectArchiveNotice,
};

interface Feature {
  icon?: LucideIcon;
  title: string;
  desc: string;
}

interface ProjectFeaturesProps {
  label?: string;
  title?: string;
  description?: string;
  features: Feature[];
  columns?: 2 | 3 | 4;
}

export function ProjectFeatures({
  label,
  title,
  description,
  features,
  columns = 3,
}: ProjectFeaturesProps) {
  const columnStyles = {
    2: "md:grid-cols-2",
    3: "md:grid-cols-2 lg:grid-cols-3",
    4: "md:grid-cols-2 lg:grid-cols-4",
  };

  return (
    <div>
      {(label || title) && (
        <ProjectSectionHeader
          label={label}
          title={title ?? ""}
          description={description}
        />
      )}
      <StaggerReveal
        className={cn(
          "grid grid-cols-1 gap-px bg-foreground/10 border border-foreground/10",
          columnStyles[columns],
        )}
      >
        {features.map((feature) => (
          <div
            key={feature.title}
            className="motion-card bg-background p-6 md:p-8 group hover:bg-foreground/[0.02] transition-colors"
          >
            {feature.icon && (
              <feature.icon
                className="w-5 h-5 mb-5 text-foreground/45 group-hover:text-foreground transition-colors"
                strokeWidth={1.5}
                aria-hidden
              />
            )}
            <h3 className="font-sans text-body font-semibold tracking-tight mb-2">
              {feature.title}
            </h3>
            <p className="font-mono text-meta leading-relaxed text-foreground/60">
              {feature.desc}
            </p>
          </div>
        ))}
      </StaggerReveal>
    </div>
  );
}

interface Stat {
  value: string;
  label: string;
}

interface ProjectStatsProps {
  stats: Stat[];
  className?: string;
}

export function ProjectStats({ stats, className }: ProjectStatsProps) {
  return (
    <StaggerReveal
      className={cn(
        "grid grid-cols-2 md:grid-cols-4 gap-8 pt-10 mt-10 border-t border-foreground/10",
        className,
      )}
    >
      {stats.map((stat) => (
        <div key={stat.label}>
          <div className="font-sans text-[clamp(28px,4vw,40px)] font-medium tracking-[-0.03em] leading-none mb-2">
            {stat.value}
          </div>
          <div className="plastic-label">{stat.label}</div>
        </div>
      ))}
    </StaggerReveal>
  );
}

interface ProjectTrustRowProps {
  items: string[];
}

/** Compact trust chips under a project hero — wraps on small screens. */
export function ProjectTrustRow({ items }: ProjectTrustRowProps) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-3 pt-4 mt-4 border-t border-foreground/10 list-none p-0 m-0">
      {items.map((item) => (
        <li
          key={item}
          className="font-mono text-meta text-foreground/60 tracking-[0.04em]"
        >
          <span className="text-foreground/45 mr-2" aria-hidden>
            ✓
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

interface PricingTier {
  name: string;
  subtitle: string;
  price: string;
  period: string;
  annual?: string;
  features: string[];
}

interface ProjectPricingProps {
  tiers: PricingTier[];
}

export function ProjectPricing({ tiers }: ProjectPricingProps) {
  const columnStyles =
    tiers.length === 1
      ? "md:grid-cols-1 max-w-md"
      : tiers.length === 2
        ? "md:grid-cols-2 max-w-3xl"
        : "md:grid-cols-3";

  return (
    <StaggerReveal
      className={cn(
        "grid grid-cols-1 gap-px bg-foreground/10 border border-foreground/10",
        columnStyles,
      )}
    >
      {tiers.map((tier) => (
        <div key={tier.name} className="motion-card bg-background p-8">
          <h3 className="font-sans text-body font-semibold tracking-tight">
            {tier.name}
          </h3>
          <p className="plastic-label mt-2 mb-6">{tier.subtitle}</p>
          <div className="font-sans text-[clamp(28px,4vw,36px)] font-medium tracking-[-0.03em] leading-none mb-1">
            {tier.price}
            <span className="font-mono text-small text-foreground/60 font-normal ml-1">
              {tier.period}
            </span>
          </div>
          {tier.annual && (
            <p className="font-mono text-meta text-foreground/60 mb-6">
              {tier.annual}
            </p>
          )}
          <ul className="space-y-3 mt-6">
            {tier.features.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2 font-mono text-meta text-foreground/65 leading-relaxed"
              >
                <span className="text-foreground/45 mt-0.5" aria-hidden>
                  ✓
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </StaggerReveal>
  );
}
