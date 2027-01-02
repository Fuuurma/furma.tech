"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { PlasticBrandLink } from "@/components/home/PlasticBrandLink";
import { PortfolioNavDropdown } from "@/components/home/PortfolioNavDropdown";
import ThemeToggle from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

interface StudioChromeProps {
  projectsSlot?: ReactNode;
  pageTitle?: string;
  onBrandReset?: () => void;
  className?: string;
}

export function StudioChrome({
  projectsSlot,
  pageTitle,
  onBrandReset,
  className,
}: StudioChromeProps) {
  return (
    <header
      data-studio-chrome
      className={cn(
        "studio-chrome shrink-0 z-50 bg-background text-foreground border-b border-foreground",
        className,
      )}
    >
      <div className="studio-chrome__row">
        <PlasticBrandLink onReset={onBrandReset} />

        <PortfolioNavDropdown />

        <div className="studio-chrome__views">
          <ThemeToggle />
          {!projectsSlot ? (
            <Link
              href="/#contact"
              className="studio-chrome__action studio-chrome__action--inline"
            >
              Contact
            </Link>
          ) : null}
        </div>

        <div
          className={cn(
            "studio-chrome__slot min-w-0 overflow-hidden",
            !projectsSlot && "studio-chrome__slot--default",
          )}
        >
          {projectsSlot ?? (
            <div className="studio-chrome__slot-inner">
              {pageTitle ? (
                <span className="plastic-label truncate hidden sm:inline">
                  {pageTitle}
                </span>
              ) : (
                <span className="plastic-label truncate">Furma.tech</span>
              )}
              <Link href="/#contact" className="studio-chrome__action">
                Contact
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
