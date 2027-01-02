"use client";

import type { ComponentProps, MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { nextRoute } from "@/lib/route-arrival";

const ROUTE_LIMIT = 1200;
const CARRIED = ["product-name", "product-ground"] as const;

interface TravelLinkProps extends Omit<ComponentProps<typeof Link>, "href"> {
  href: string;
  within?: string;
}

function carry(link: HTMLElement, within?: string): void {
  const scope = (within ? link.closest(within) : null) ?? link;
  document
    .querySelectorAll<HTMLElement>(".peek-name, .peek-stage")
    .forEach((element) => element.style.setProperty("view-transition-name", "none"));
  for (const name of CARRIED) {
    const match = scope.matches(`[data-carry="${name}"]`)
      ? scope
      : scope.querySelector<HTMLElement>(`[data-carry="${name}"]`);
    if (match instanceof HTMLElement) match.style.setProperty("view-transition-name", name);
  }
}

export function TravelLink({ href, within, onClick, ...props }: TravelLinkProps) {
  const router = useRouter();

  const travel = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      typeof document.startViewTransition !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    event.preventDefault();
    carry(event.currentTarget, within);
    document.documentElement.dataset.travelled = "true";
    const transition = document.startViewTransition(() => {
      const arrived = nextRoute(ROUTE_LIMIT);
      router.push(href);
      return arrived;
    });
    transition.ready.catch(() => {});
    transition.finished.catch(() => {});
  };

  return <Link {...props} href={href} onClick={travel} />;
}
