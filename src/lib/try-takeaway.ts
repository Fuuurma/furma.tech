import { HOME_PROJECTS, liveUrlFor } from "./home-projects";
import { portfolioExampleFor } from "./portfolio-examples";

export function briefFor(projectId: string): string | null {
  const example = portfolioExampleFor(projectId);
  const project = HOME_PROJECTS.find((item) => item.id === projectId);
  if (!example || !project) return null;
  const lines = [
    `${project.name} — ${project.status}`,
    `Furma.tech local example — ${example.action}`,
    `Case page: ${example.href}`,
  ];
  if (project.live) lines.push(`Live product: ${liveUrlFor(projectId)}`);
  lines.push("Contact: /#contact");
  return lines.join("\n");
}

export function tryLetterBriefHref(projectId: string): string | null {
  if (!projectId || projectId.length > 64 || briefFor(projectId) === null) {
    return null;
  }
  const params = new URLSearchParams();
  params.set("interest", projectId);
  params.set("tried", projectId);
  params.set("brief", projectId);
  return `/#contact?${params.toString()}`;
}

export interface TryTakeawayClipboard {
  writeText(text: string): Promise<void>;
}

export type TryTakeawayCopyOutcome =
  | { kind: "copied" }
  | { kind: "manual" };

export interface TryTakeawayCopyHandoff {
  copy(
    projectId: string,
    onOutcome: (outcome: TryTakeawayCopyOutcome) => void,
  ): boolean;
  invalidate(): void;
}

function browserClipboard(): TryTakeawayClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

export function createTryTakeawayCopyHandoff(
  getClipboard: () => TryTakeawayClipboard | null | undefined = browserClipboard,
): TryTakeawayCopyHandoff {
  let generation = 0;
  let writing = false;
  return {
    copy(projectId, onOutcome) {
      if (writing) return false;
      writing = true;
      const ticket = generation;
      const brief = briefFor(projectId);
      const settle = (outcome: TryTakeawayCopyOutcome) => {
        writing = false;
        if (ticket === generation) onOutcome(outcome);
      };
      if (!brief) {
        settle({ kind: "manual" });
        return false;
      }
      let clipboard: TryTakeawayClipboard | null | undefined;
      try {
        clipboard = getClipboard();
      } catch {
        clipboard = undefined;
      }
      if (!clipboard || typeof clipboard.writeText !== "function") {
        settle({ kind: "manual" });
        return false;
      }
      let pending: Promise<void>;
      try {
        pending = clipboard.writeText(brief);
      } catch {
        settle({ kind: "manual" });
        return false;
      }
      void Promise.resolve(pending).then(
        () => settle({ kind: "copied" }),
        () => settle({ kind: "manual" }),
      );
      return true;
    },
    invalidate() {
      generation += 1;
    },
  };
}
