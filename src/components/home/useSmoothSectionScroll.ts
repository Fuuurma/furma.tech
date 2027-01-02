"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import {
  sectionKeyDirection,
  shouldAdvanceSection,
  type ScrollMetrics,
} from "@/lib/section-scroll";

export type GoToOptions = {
  /** Move focus to the destination section panel after the index updates */
  focus?: boolean;
  /** Bypass the transition lock (CTAs, reel, hash jumps) */
  force?: boolean;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

function isSpaceActivator(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "BUTTON" || tag === "A" || tag === "SUMMARY") return true;
  const role = target.getAttribute("role");
  if (
    role === "button" ||
    role === "link" ||
    role === "menuitem" ||
    role === "tab" ||
    role === "checkbox" ||
    role === "switch"
  ) {
    return true;
  }
  return Boolean(target.closest("button, a, [role='button'], [role='link']"));
}

function metricsForElement(el: HTMLElement): ScrollMetrics {
  return {
    scrollTop: el.scrollTop,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  };
}

function scrollMetricsFor(target: EventTarget | null): ScrollMetrics | null {
  if (!(target instanceof Element)) return null;
  const scrollable = target.closest("[data-section-scroll]");
  if (!(scrollable instanceof HTMLElement)) return null;
  return metricsForElement(scrollable);
}

function scrollRegionFor(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const ancestor = target.closest("[data-section-scroll]");
  if (ancestor instanceof HTMLElement) return ancestor;
  const panel = target.closest(".plastic-home__panel");
  if (!(panel instanceof HTMLElement) || panel.inert) return null;
  const region = panel.querySelector("[data-section-scroll]");
  return region instanceof HTMLElement ? region : null;
}

function ownsScroll(target: EventTarget | null): boolean {
  if (document.querySelector('[data-scroll-hold][data-state="open"]')) return true;
  if (!(target instanceof Element)) return false;
  const region = target.closest("[data-section-scroll], .plastic-home__panel");
  for (let el: Element | null = target; el && el !== region; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 2) continue;
    const overflow = getComputedStyle(el).overflowY;
    if (overflow === "auto" || overflow === "scroll") return true;
  }
  return false;
}

const SECTION_PAGE_KEYS = new Set(["PageDown", "PageUp", " ", "Spacebar"]);

function scrollKeyRegion(
  region: HTMLElement,
  key: string,
  direction: 1 | -1,
): void {
  const magnitude = SECTION_PAGE_KEYS.has(key)
    ? region.clientHeight
    : Math.max(48, Math.round(region.clientHeight / 5));
  region.scrollBy({ top: magnitude * direction, behavior: "instant" });
}

/**
 * Focus inside the open portfolio menu — the menu owns section keys there.
 * The trigger only counts while its panel is mounted, so arrows on a closed
 * trigger keep touring; React-claimed keys (preventDefaulted) always win.
 */
function isMenuTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("#portfolio-nav-panel")) return true;
  return Boolean(
    target.closest(".plastic-reel__portfolio-wrap") &&
      document.getElementById("portfolio-nav-panel"),
  );
}

/**
 * Fullscreen section snap for the plastic home.
 * Wheel/touch advance sections; keyboard supports arrows, space, page keys, home/end.
 */
export function useSmoothSectionScroll(total: number) {
  const [activeIndex, setActiveIndex] = useState(0);
  const isScrolling = useRef(false);
  const lockTimer = useRef<number | null>(null);
  const touchStart = useRef(0);
  const touchOwned = useRef(false);
  // Boundary snapshot at gesture start: a swipe that begins mid-region
  // belongs to the region even if the scroll hits the edge mid-gesture.
  const touchMetrics = useRef<ScrollMetrics | null>(null);
  const activeRef = useRef(0);
  const reduceMotion = useStableReducedMotion();
  const focusTargetRef = useRef<((index: number) => void) | null>(null);

  useEffect(() => {
    activeRef.current = activeIndex;
  }, [activeIndex]);

  const setFocusHandler = useCallback((handler: ((index: number) => void) | null) => {
    focusTargetRef.current = handler;
  }, []);

  const goTo = useCallback(
    (index: number, options: GoToOptions = {}) => {
      const { focus = false, force = false } = options;
      const clamped = Math.max(0, Math.min(total - 1, index));
      if (clamped === activeRef.current) {
        if (focus) focusTargetRef.current?.(clamped);
        return;
      }
      if (isScrolling.current && !force) return;

      if (lockTimer.current !== null) {
        window.clearTimeout(lockTimer.current);
        lockTimer.current = null;
      }

      isScrolling.current = true;
      setActiveIndex(clamped);

      const lockMs = reduceMotion || prefersReducedMotion() ? 50 : 850;
      lockTimer.current = window.setTimeout(() => {
        isScrolling.current = false;
        lockTimer.current = null;
      }, lockMs);

      if (focus) {
        // Wait a frame so inert/aria-hidden flip before focus moves.
        requestAnimationFrame(() => {
          focusTargetRef.current?.(clamped);
        });
      }
    },
    [total, reduceMotion],
  );

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (ownsScroll(e.target)) return;
      const direction = e.deltaY > 0 ? 1 : -1;
      if (!shouldAdvanceSection(direction, scrollMetricsFor(e.target))) return;

      e.preventDefault();
      if (isScrolling.current) return;
      goTo(activeRef.current + direction);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (isTypingTarget(e.target)) return;
      if (isMenuTarget(e.target)) return;

      if (e.key === "Escape") {
        const chrome = document.querySelector<HTMLElement>("[data-studio-chrome]");
        const focusable = chrome?.querySelector<HTMLElement>(
          "a, button, [tabindex]:not([tabindex='-1'])",
        );
        if (focusable) {
          e.preventDefault();
          focusable.focus();
        }
        return;
      }

      const isSpaceKey = e.key === " " || e.key === "Spacebar";
      const direction = sectionKeyDirection(e.key, {
        modified: e.ctrlKey || e.altKey || e.metaKey || e.shiftKey,
        activates: isSpaceKey && isSpaceActivator(e.target),
      });

      if (direction !== null) {
        const region = scrollRegionFor(e.target);
        if (
          region &&
          !shouldAdvanceSection(direction, metricsForElement(region))
        ) {
          e.preventDefault();
          scrollKeyRegion(region, e.key, direction);
          return;
        }
        e.preventDefault();
        goTo(activeRef.current + direction, { focus: true });
        return;
      }

      if (isSpaceKey) {
        if (isSpaceActivator(e.target)) return;
        e.preventDefault();
        goTo(activeRef.current + 1, { focus: true });
        return;
      }

      if (e.key === "Home") {
        e.preventDefault();
        goTo(0, { focus: true, force: true });
        return;
      }

      if (e.key === "End") {
        e.preventDefault();
        goTo(total - 1, { focus: true, force: true });
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      touchStart.current = e.touches[0].clientY;
      touchMetrics.current = scrollMetricsFor(e.target);
      touchOwned.current = ownsScroll(e.target);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      if (!touch || touchOwned.current) return;
      const diff = touchStart.current - touch.clientY;
      if (Math.abs(diff) <= 50) return;
      const direction = diff > 0 ? 1 : -1;
      // Judged on the gesture-start snapshot: a swipe that begins
      // mid-region is consumed whole, matching the wheel boundary.
      if (!shouldAdvanceSection(direction, touchMetrics.current)) {
        return;
      }
      goTo(activeRef.current + direction);
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
      if (lockTimer.current !== null) window.clearTimeout(lockTimer.current);
    };
  }, [goTo, total]);

  return { activeIndex, goTo, setFocusHandler };
}
