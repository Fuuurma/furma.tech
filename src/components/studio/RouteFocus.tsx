"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  ROUTE_FOCUS_TARGET_ID,
  shouldMoveRouteFocus,
} from "@/lib/route-focus";

let lastPathname: string | null = null;

export function RouteFocus() {
  const pathname = usePathname();

  useEffect(() => {
    if (
      shouldMoveRouteFocus({
        lastPathname,
        pathname,
        hash: window.location.hash,
      })
    ) {
      document
        .getElementById(ROUTE_FOCUS_TARGET_ID)
        ?.focus({ preventScroll: true });
    }
    lastPathname = pathname;
  }, [pathname]);

  return null;
}
