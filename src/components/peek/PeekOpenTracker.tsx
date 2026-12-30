"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/lib/track-event";

interface PeekOpenTrackerProps {
  projectId: string;
}

export function PeekOpenTracker({ projectId }: PeekOpenTrackerProps) {
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    if (recorded.current === projectId) return;
    recorded.current = projectId;
    trackEvent("peek_open", { product: projectId });
  }, [projectId]);

  return null;
}
