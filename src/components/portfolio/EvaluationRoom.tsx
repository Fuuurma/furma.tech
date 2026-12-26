"use client";

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { HOME_PROJECTS, type HomeProject } from "@/lib/home-projects";
import {
  decodeEvaluationRoom,
  encodeEvaluationRoom,
  EVALUATION_ROOM_HASH_PREFIX,
  type EvaluationRoom as EvaluationRoomData,
} from "@/lib/evaluation-room";
import { OWN_ARRIVAL_FOOTER } from "@/lib/renfe-own-times";
import {
  DEFAULT_PRINT_WIDTH_MM,
  evaluateScanCheck,
} from "@/lib/qart-scan-check";
import {
  BYTE_MODE_EC_M_CAPACITY,
  utf8ByteLength,
  versionModulesFor,
} from "@/lib/qart-own-text";
import {
  createTryLinkCopyHandoff,
  type TryLinkClipboard,
} from "@/lib/try-link";
import { shortlistLetterHref } from "@/lib/try-shortlist-letter";
import { trackEvent } from "@/lib/track-event";

const EvaluationRoomFork = lazy(() =>
  import("@/components/portfolio/EvaluationRoomFork").then((module) => ({
    default: module.EvaluationRoomFork,
  })),
);

type CopyState = "idle" | "copied" | "manual";

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/75",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const DOOR_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/60",
  "underline underline-offset-4",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const FIELD_CLASS = [
  "min-h-[44px] min-w-0 border border-foreground/25 bg-transparent px-3 py-2",
  "font-mono text-small text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function browserClipboard(): TryLinkClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

function roomFromHash(hash: string): EvaluationRoomData | null {
  if (hash.startsWith("#room=")) {
    return decodeEvaluationRoom(
      `${EVALUATION_ROOM_HASH_PREFIX}${hash.slice("#room=".length)}`,
    );
  }
  return decodeEvaluationRoom(hash);
}

function hasRoomHash(hash: string): boolean {
  return (
    hash.startsWith(EVALUATION_ROOM_HASH_PREFIX) || hash.startsWith("#room=")
  );
}

function verdictLines(
  projectId: string,
  room: EvaluationRoomData,
): readonly string[] {
  const lines: string[] = [];
  if (projectId === "putarenfe") {
    if (room.renfe.from.trim() !== "" || room.renfe.to.trim() !== "") {
      lines.push(`${room.renfe.from} → ${room.renfe.to}`);
    }
    lines.push(`${room.renfe.budgetMinutes}-minute delay budget`);
    lines.push(OWN_ARRIVAL_FOOTER);
  }
  if (projectId === "pond") {
    if (room.pond.title.trim() !== "") {
      lines.push(`Captured: ${room.pond.title}`);
    }
    lines.push(
      room.pond.day === "tomorrow"
        ? "Planned for tomorrow"
        : "Planned for today",
    );
  }
  if (projectId === "qart") {
    if (room.qart.label.trim() !== "") {
      lines.push(`Label: ${room.qart.label}`);
    }
    const modules = versionModulesFor(room.qart.version);
    const capacity = BYTE_MODE_EC_M_CAPACITY[room.qart.version - 1];
    if (capacity !== undefined) {
      lines.push(
        `Version ${room.qart.version} — ${modules} × ${modules} modules, ${utf8ByteLength(room.qart.label)} of ${capacity} bytes at EC-M.`,
      );
    }
    const check = evaluateScanCheck(modules, DEFAULT_PRINT_WIDTH_MM);
    lines.push(
      `At the studio default ${DEFAULT_PRINT_WIDTH_MM} mm print width: ${check.statement}`,
    );
  }
  if (projectId === "gambit-deck" && room.gambitNote.trim() !== "") {
    lines.push(`Note: ${room.gambitNote}`);
  }
  return lines;
}

export function EvaluationRoomNotice({
  sawRoomHash,
}: {
  sawRoomHash: boolean;
}) {
  if (!sawRoomHash) return null;
  return (
    <section
      aria-labelledby="evaluation-room-title"
      className="border-t border-foreground/10 bg-background px-6 py-10 md:px-12 md:py-12"
    >
      <p id="evaluation-room-title" className="plastic-label m-0">
        Shared evaluation
      </p>
      <p className="mt-4 mb-0 max-w-[60ch] font-mono text-small leading-relaxed text-foreground/75">
        No shared evaluation in this link yet.
      </p>
      <p className="mt-2 mb-0 max-w-[60ch] font-mono text-meta leading-relaxed text-foreground/60">
        This link&apos;s evaluation could not be read. Nothing is shown
        rather than invented.
      </p>
    </section>
  );
}

export function EvaluationRoom() {
  const [room, setRoom] = useState<EvaluationRoomData | null>(null);
  const [sawRoomHash, setSawRoomHash] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [copyPending, setCopyPending] = useState(false);
  const [handoff] = useState(() => createTryLinkCopyHandoff(browserClipboard));
  const openedPayloadRef = useRef<string | null>(null);

  useEffect(() => {
    const readHash = () => {
      const hash = window.location.hash;
      setSawRoomHash(hasRoomHash(hash));
      const decoded = roomFromHash(hash);
      setRoom(decoded);
      setCopyState("idle");
      setCopyPending(false);
      handoff.invalidate();
      if (decoded && openedPayloadRef.current !== hash) {
        openedPayloadRef.current = hash;
        trackEvent("evaluation_room_open", {
          products: decoded.productIds.length,
        });
      }
    };
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, [handoff]);

  useEffect(() => () => handoff.invalidate(), [handoff]);

  if (!room) {
    return <EvaluationRoomNotice sawRoomHash={sawRoomHash} />;
  }

  const projects: HomeProject[] = room.productIds.flatMap((id) => {
    const project = HOME_PROJECTS.find((item) => item.id === id);
    return project ? [project] : [];
  });
  const encoded = encodeEvaluationRoom(room);
  const absoluteLink =
    encoded === null ? "" : `${window.location.origin}/portfolio${encoded}`;
  const letterHref = shortlistLetterHref(room.productIds);
  const count = room.productIds.length;

  function handleCopy() {
    if (encoded === null || typeof window === "undefined") return;
    const absolute = `${window.location.origin}/portfolio${encoded}`;
    setCopyState("idle");
    const started = handoff.copy(absolute, (outcome) => {
      setCopyPending(false);
      if (outcome.kind === "copied") {
        setCopyState("copied");
        trackEvent("evaluation_room_copy", { products: count });
      } else {
        setCopyState("manual");
      }
    });
    if (started) setCopyPending(true);
  }

  return (
    <section
      aria-labelledby="evaluation-room-title"
      className="border-t border-foreground/10 bg-background px-6 py-10 md:px-12 md:py-12"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p id="evaluation-room-title" className="plastic-label m-0">
          Shared evaluation
        </p>
        <p className="m-0 font-mono text-label text-foreground/70">
          {count === 1 ? "1 product" : `${count} products`} — view, copy, or
          seed your letter.
        </p>
      </div>

      {room.need.trim() !== "" ? (
        <p className="mt-6 mb-0 max-w-[60ch] font-mono text-small leading-relaxed text-foreground/75">
          {room.need}
        </p>
      ) : null}

      {projects.length > 0 ? (
        <ul className="mt-8 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li
              key={project.id}
              className="border border-foreground/15 p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="m-0 font-mono text-body text-foreground">
                  {project.name}
                </h3>
                <p className="m-0 font-mono text-meta uppercase tracking-[0.14em] text-foreground/60">
                  {project.status}
                </p>
              </div>
              <p className="mt-3 mb-0 font-mono text-small leading-relaxed text-foreground/75">
                {project.description}
              </p>
              {verdictLines(project.id, room).map((line) => (
                <p
                  key={line}
                  className="mt-2 mb-0 font-mono text-meta leading-relaxed text-foreground/60"
                >
                  {line}
                </p>
              ))}
            </li>
          ))}
        </ul>
      ) : null}

      <Suspense fallback={null}>
        <EvaluationRoomFork room={room} />
      </Suspense>

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-foreground/10 pt-5">
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {copyState === "copied" && "Room link copied."}
          {copyState === "manual" && "Copy failed. Select the link below."}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          disabled={copyPending || encoded === null}
          className={BUTTON_CLASS}
        >
          {copyPending ? "Copying…" : "Copy room link"}
        </button>
        {letterHref ? (
          <a
            href={letterHref}
            onClick={() =>
              trackEvent("evaluation_room_letter_seed", { products: count })
            }
            className={DOOR_CLASS}
          >
            Add this evaluation to my letter
          </a>
        ) : null}
      </div>
      {copyState === "manual" ? (
        <input
          readOnly
          value={absoluteLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Copy the room link from here"
          className={`${FIELD_CLASS} mt-3 w-full`}
        />
      ) : null}
    </section>
  );
}
