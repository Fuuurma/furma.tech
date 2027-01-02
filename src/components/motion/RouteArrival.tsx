"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { routeArrived } from "@/lib/route-arrival";

export function RouteArrival() {
  const pathname = usePathname();
  useEffect(() => {
    routeArrived();
  }, [pathname]);
  return null;
}
