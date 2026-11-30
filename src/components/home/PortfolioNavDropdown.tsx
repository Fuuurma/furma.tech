"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { HOME_PROJECTS, type HomeProject } from "@/lib/home-projects";
import { EASE_OUT_EXPO, motionDuration } from "@/lib/motion";
import { splitProjectColumns } from "@/lib/portfolio-nav";
import { nextMenuIndex, type MenuNavKey } from "@/lib/section-scroll";
import { cn } from "@/lib/utils";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";

const [firstColumn, secondColumn] = splitProjectColumns(HOME_PROJECTS);

function catalogueIndex(project: HomeProject): number {
  return HOME_PROJECTS.findIndex((p) => p.id === project.id);
}

function menuItems(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('#portfolio-nav-panel [role="menuitem"]'),
  );
}

function focusMenuItem(index: number) {
  menuItems()[index]?.focus();
}

function isInsidePortfolioMenu(node: Node | null) {
  if (!node || !(node instanceof Element)) return false;
  return Boolean(
    node.closest(".plastic-reel__portfolio-wrap") ||
      node.closest("#portfolio-nav-panel"),
  );
}

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

function ProjectMenuCell({
  project,
  index,
  isActive,
  onNavigate,
}: {
  project: HomeProject;
  index: number;
  isActive: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={project.href}
      role="menuitem"
      className={cn(
        "studio-portfolio-panel__cell",
        isActive && "studio-portfolio-panel__cell--active",
      )}
      onClick={onNavigate}
    >
      <span className="studio-portfolio-panel__swatch" aria-hidden />
      <span className="studio-portfolio-panel__index" aria-hidden>
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className="studio-portfolio-panel__copy">
        <span className="studio-portfolio-panel__name">{project.name}</span>
        <span className="studio-portfolio-panel__meta">{project.status}</span>
      </span>
      <span className="studio-portfolio-panel__arrow" aria-hidden>
        →
      </span>
    </Link>
  );
}

export function PortfolioNavDropdown() {
  const pathname = usePathname();
  const isClient = useIsClient();
  const [open, setOpen] = useState(false);
  const [panelTop, setPanelTop] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useStableReducedMotion();

  const syncPanelPosition = useCallback(() => {
    const chrome = wrapRef.current?.closest(".studio-chrome");
    if (chrome) {
      setPanelTop(chrome.getBoundingClientRect().bottom);
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const closeMenu = useCallback(() => {
    clearCloseTimer();
    setOpen(false);
  }, [clearCloseTimer]);

  const closeMenuEvent = useEffectEvent(closeMenu);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimer.current = setTimeout(() => setOpen(false), 200);
  }, [clearCloseTimer]);

  const handleOpen = useCallback(() => {
    clearCloseTimer();
    syncPanelPosition();
    setOpen(true);
  }, [clearCloseTimer, syncPanelPosition]);

  const handlePanelKeyDown = (e: React.KeyboardEvent) => {
    const key = e.key;
    if (key !== "ArrowDown" && key !== "ArrowUp" && key !== "Home" && key !== "End") {
      return;
    }
    const items = menuItems();
    if (items.length === 0) return;
    e.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    focusMenuItem(nextMenuIndex(Math.max(current, 0), items.length, key as MenuNavKey));
  };

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => syncPanelPosition();
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, syncPanelPosition]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      closeMenuEvent();
      triggerRef.current?.focus();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!isInsidePortfolioMenu(e.target as Node)) closeMenuEvent();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const panel = (
    <AnimatePresence>
      {open && (
        <motion.div
          id="portfolio-nav-panel"
          role="menu"
          aria-label="Portfolio projects"
          className="studio-portfolio-panel"
          data-section-scroll
          style={{ top: panelTop }}
          initial={reduceMotion ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: motionDuration.base, ease: EASE_OUT_EXPO }}
          onMouseEnter={handleOpen}
          onMouseLeave={scheduleClose}
          onKeyDown={handlePanelKeyDown}
        >
          <header className="studio-portfolio-panel__head">
            <span className="studio-portfolio-panel__title">Portfolio</span>
            <Link
              href="/portfolio"
              role="menuitem"
              className="studio-portfolio-panel__list-link motion-link"
              onClick={closeMenu}
            >
              <span>View full index</span>
              <span aria-hidden>→</span>
            </Link>
          </header>

          <div className="studio-portfolio-panel__grid">
            <div className="studio-portfolio-panel__col">
              {firstColumn.map((project) => (
                <ProjectMenuCell
                  key={project.id}
                  project={project}
                  index={catalogueIndex(project)}
                  isActive={
                    pathname === project.href ||
                    pathname.startsWith(`${project.href}/`)
                  }
                  onNavigate={closeMenu}
                />
              ))}
            </div>
            <div className="studio-portfolio-panel__col">
              {secondColumn.map((project) => (
                <ProjectMenuCell
                  key={project.id}
                  project={project}
                  index={catalogueIndex(project)}
                  isActive={
                    pathname === project.href ||
                    pathname.startsWith(`${project.href}/`)
                  }
                  onNavigate={closeMenu}
                />
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div
      ref={wrapRef}
      className="plastic-reel__portfolio-wrap"
      onMouseEnter={handleOpen}
      onMouseLeave={scheduleClose}
      onFocus={handleOpen}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        if (!isInsidePortfolioMenu(next)) scheduleClose();
      }}
    >
      <Link
        ref={triggerRef}
        href="/portfolio"
        className={cn(
          "plastic-reel__portfolio",
          open && "plastic-reel__portfolio--open",
        )}
        aria-label="Portfolio"
        aria-expanded={open}
        aria-controls={open ? "portfolio-nav-panel" : undefined}
        aria-haspopup="menu"
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown") return;
          e.preventDefault();
          handleOpen();
          // The panel portals on the next commit — focus after mount.
          window.setTimeout(() => focusMenuItem(0), 0);
        }}
        onClick={(e) => {
          // Touch: first tap opens; second tap follows the link to the index.
          if (window.matchMedia("(hover: none)").matches) {
            if (!open) {
              e.preventDefault();
              handleOpen();
            } else {
              closeMenu();
            }
          }
        }}
      >
        <span>Portfolio</span>
        <span className="plastic-reel__portfolio-chevron" aria-hidden>
          {open ? "↑" : "↓"}
        </span>
      </Link>

      {isClient && createPortal(panel, document.body)}
    </div>
  );
}
