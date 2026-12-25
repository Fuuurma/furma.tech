"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { suggestRoutesForPath } from "@/lib/not-found-suggestions";

export function NotFoundRecovery() {
  const pathname = usePathname() ?? "";
  const suggestions = suggestRoutesForPath(pathname);

  return (
    <div className="mt-16 border-t border-border/70 pt-10">
      {suggestions.length > 0 ? (
        <div className="mb-12">
          <p className="plastic-label mb-5">Closest matches</p>
          <ul className="space-y-0">
            {suggestions.map((suggestion) => (
              <li key={suggestion.id} className="border-b border-border/50">
                <Link
                  href={suggestion.href}
                  className="group flex min-h-[44px] items-baseline justify-between gap-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  <span className="flex min-w-0 items-baseline gap-3">
                    <span className="text-[15px] text-foreground transition-colors group-hover:text-foreground/70">
                      {suggestion.label}
                    </span>
                    <span className="plastic-label text-foreground/45">
                      {suggestion.detail}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    {suggestion.live ? (
                      <span className="plastic-label text-foreground/40">
                        Live beta
                      </span>
                    ) : null}
                    <span
                      className="text-foreground/35 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    >
                      →
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <p className="plastic-label mb-5">Current work</p>
        <ul className="grid grid-cols-1 gap-x-8 gap-y-0 sm:grid-cols-2">
          {HOME_PROJECTS.map((project) => (
            <li key={project.id} className="border-b border-border/40">
              <Link
                href={project.href}
                className="group flex min-h-[44px] items-baseline justify-between gap-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                <span className="text-[14px] text-foreground/75 transition-colors group-hover:text-foreground">
                  {project.name}
                </span>
                <span className="plastic-label text-foreground/35">
                  {project.category}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
