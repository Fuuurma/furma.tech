"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/lib/track-event";
import { claimPeekOpen } from "@/lib/peek-open-guard";

interface PeekOpenTrackerProps {
  projectId: string;
}

export function PeekOpenTracker({ projectId }: PeekOpenTrackerProps) {
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    if (recorded.current === projectId) return;
    recorded.current = projectId;
    let storage: { getItem(key: string): string | null; setItem(key: string, value: string): void } | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
    if (!claimPeekOpen(storage, projectId)) return;
    trackEvent("peek_open", { product: projectId });
  }, [projectId]);

  return null;
}
