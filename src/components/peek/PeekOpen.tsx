"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/lib/track-event";

export function PeekOpen({ projectId }: { projectId: string }) {
  const firedFor = useRef<string | null>(null);

  useEffect(() => {
    if (firedFor.current === projectId) return;
    firedFor.current = projectId;
    trackEvent("peek_open", { product: projectId });
  }, [projectId]);

  return null;
}
