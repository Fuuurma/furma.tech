"use client";

// Immersive full-page home: section-navigated panels with focus managed per panel
// (focus moves with content via preventScroll), a validated contact form whose
// outcomes hand focus to the field, alert or sent panel, and scroll lock.

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

import { submitContactForm } from "@/lib/server-actions";
import {
  contactInterestField,
  validateContactFormClient,
} from "@/lib/contact-client-validation";
import {
  contactDraftMailto,
  contactDraftPlainText,
  contactLetterDraft,
  createContactCopyHandoff,
  earlyLookMessage,
  updateContactLetter,
  CONTACT_EMAIL,
  type ContactDraft,
  type ContactLetter,
} from "@/lib/contact-mailto";
import {
  contactLocationUrl,
  parseContactLocation,
  type ContactInterest,
  type ContactLocation,
} from "@/lib/contact-link";
import {
  clearContactDraft,
  readContactDraft,
  writeContactDraft,
  type StoredContactDraft,
} from "@/lib/contact-draft-store";
import { HOME_PROJECTS } from "@/lib/home-projects";
import {
  briefSpanInMessage,
  clearBriefFromMessage,
  insertBriefIntoMessage,
  tryLetterBriefIdFromHash,
  tryLetterBriefInsert,
} from "@/lib/try-letter-brief";
import {
  insertVerdictIntoMessage,
  verdictCodeFromContactHash,
} from "@/lib/try-verdict-letter";
import { encodeShortlistHash } from "@/lib/try-shortlist";
import {
  composeShortlistLetter,
  shortlistIdsFromContactHash,
} from "@/lib/try-shortlist-letter";
import { EASE_OUT_EXPO } from "@/lib/motion";
import {
  buildHomeReelItems,
  HOME_SECTION,
  reelIndexForSection,
} from "@/lib/home-reel";
import { trackEvent } from "@/lib/track-event";
import { HOME_RESET_EVENT } from "@/components/home/PlasticBrandLink";
import { SectionReelBar } from "@/components/home/SectionReelBar";
import { StudioChrome } from "@/components/studio/StudioChrome";
import ThemeToggle from "@/components/ThemeToggle";
import { ScrollProgress } from "@/components/home/ScrollProgress";
import { ContactTopic } from "@/components/home/ContactTopic";
import {
  contactLocationWithTried,
  triedFromContactHash,
  triedLineMessage,
  tryWriteForTried,
  type TryWrite,
} from "@/components/portfolio/PortfolioExamples";
import { PlasticProjectSlide } from "@/components/home/PlasticProjectSlide";
import { PROJECT_HERO_MAP } from "@/lib/project-heroes";
import { SlideReveal } from "@/components/motion/SlideReveal";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import {
  useSmoothSectionScroll,
  type GoToOptions,
} from "@/components/home/useSmoothSectionScroll";
import { cn } from "@/lib/utils";

const DitherWave = dynamic(
  () => import("@/components/dither-wave-tw").then((mod) => mod.DitherWave),
  { ssr: false },
);
const FloatingProjectCards = dynamic(
  () =>
    import("@/components/home/FloatingProjectCards").then(
      (mod) => mod.FloatingProjectCards,
    ),
  { ssr: false },
);
const StudioWaterFooter = dynamic(
  () =>
    import("@/components/studio/StudioWaterFooter").then(
      (mod) => mod.StudioWaterFooter,
    ),
  { ssr: false },
);

const SECTIONS = [
  { id: "hero", type: "hero" as const },
  { id: "portfolio-index", type: "portfolio-index" as const },
  ...HOME_PROJECTS.map((p) => ({
    id: p.id,
    type: "project" as const,
    projectId: p.id,
  })),
  { id: "contact", type: "contact" as const },
  { id: "footer", type: "footer" as const },
];

const TOTAL = SECTIONS.length;
const FIRST_PROJECT_SECTION = HOME_SECTION.firstProject;
const CONTACT_SECTION = HOME_SECTION.contact;
const HOME_REEL_ITEMS = buildHomeReelItems();

function sectionLabel(index: number): string {
  const section = SECTIONS[index];
  if (!section) return `Section ${index + 1}`;
  if (section.type === "hero") return "Introduction";
  if (section.type === "portfolio-index") return "Portfolio index";
  if (section.type === "contact") return "Contact";
  if (section.type === "footer") return "Studio";
  if (section.type === "project") {
    const project = HOME_PROJECTS.find((p) => p.id === section.id);
    return project?.name ?? section.id;
  }
  return `Section ${index + 1}`;
}

function LetterSpacedTitle({
  text,
  reserve = true,
}: {
  text: string;
  /** The wave thins its ink behind the words. A lens does that job itself. */
  reserve?: boolean;
}) {
  const reduceMotion = useStableReducedMotion();
  return (
    <h1
      className="plastic-hero-title"
      aria-label={text}
      data-screen-reserve={reserve || undefined}
    >
      {text.split("").map((char, i) => (
        <span
          key={`${char}-${i}`}
          className={cn(
            "plastic-hero-letter",
            reduceMotion && "plastic-hero-letter--static",
          )}
          style={
            reduceMotion
              ? undefined
              : { animationDelay: `${0.08 + i * 0.04}s` }
          }
          aria-hidden="true"
        >
          {char === " " ? "\u00a0" : char}
        </span>
      ))}
    </h1>
  );
}

/** True on a phone-width viewport; the wave prints finer there. */
function useCompactViewport() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const sync = () => setCompact(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return compact;
}

function HeroSlide({
  onEnterWork,
  onContact,
}: {
  onEnterWork: () => void;
  onContact: () => void;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const compact = useCompactViewport();

  return (
    <div className="plastic-entry-frame" ref={surfaceRef}>
      {/* The hero is the house's wave: it prints the swell that says the page
          continues, and the swell waits for an idle reader. The entry's own
          type keeps clean paper around itself on the plate. */}
      <DitherWave
        surfaceRef={surfaceRef}
        primaryColor="var(--entry-paper)"
        secondaryColor="var(--entry-ink)"
        tertiaryColor="var(--entry-ink)"
        speed={0.6}
        intensity={1}
        scale={compact ? 3.4 : 5}
        downScale={0.5}
        quality="medium"
        maxFPS={60}
        idleCue
        idleCueDelay={5000}
        interactive
      />
      {/* The entry carries no chrome, so the one control a visitor may want
          before reading anything sits in the corner: the theme. */}
      <div className="plastic-entry-theme">
        <ThemeToggle />
      </div>
      <div className="plastic-entry" data-section-scroll>
        <div className="plastic-entry-center">
          {/* One reserve around both lines: the ink thins behind the words as a
              soft halo, not as a box behind a label. */}
          <div className="plastic-entry-name" data-screen-reserve>
            <LetterSpacedTitle text="furma.tech" reserve={false} />
            <p className="plastic-entry-kind plastic-entry-kind--under-name">
              Furma&apos;s own products
            </p>
          </div>
        </div>
        <div className="plastic-entry-foot">
          <div className="plastic-entry-actions">
            <button
              type="button"
              data-entry-action="projects"
              onClick={onEnterWork}
              className="plastic-cta plastic-cta--primary"
            >
              See projects <span aria-hidden>↓</span>
            </button>
            <button
              type="button"
              data-entry-action="contact"
              onClick={onContact}
              className="plastic-cta plastic-cta--inverse plastic-cta--quiet"
            >
              Contact
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* What the studio builds, one kind at a time. The sentence stays put and only
   the kind changes, so the line reads as a claim about one kind of work at a
   time instead of a list. */
const STUDIO_TYPES = ["games", "tools", "civic tech"] as const;
const STUDIO_TYPE_HOLD = 2600;

// The kind set in the biggest type on the page. It changes under the reader at
// a walk's pace; the slot is sized for the longest kind so the centred line
// never shifts sideways between words. The list is exposed once, in the
// headline's own text, and the moving copy is decoration for the eye.
const STUDIO_TYPE_TRANSITION_MS = 360;

function RotatingType({ isActive }: { isActive: boolean }) {
  const reduceMotion = useStableReducedMotion();
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"visible" | "exiting" | "entering">(
    "visible",
  );

  useEffect(() => {
    if (!isActive || reduceMotion) return;
    let swapTimer: number | null = null;
    let enterRaf: number | null = null;

    const id = window.setInterval(() => {
      setPhase("exiting");
      swapTimer = window.setTimeout(() => {
        setIndex((current) => (current + 1) % STUDIO_TYPES.length);
        setPhase("entering");
        enterRaf = window.requestAnimationFrame(() => {
          setPhase("visible");
          enterRaf = null;
        });
        swapTimer = null;
      }, STUDIO_TYPE_TRANSITION_MS);
    }, STUDIO_TYPE_HOLD);

    return () => {
      window.clearInterval(id);
      if (swapTimer !== null) window.clearTimeout(swapTimer);
      if (enterRaf !== null) window.cancelAnimationFrame(enterRaf);
    };
  }, [isActive, reduceMotion]);

  if (reduceMotion) {
    return (
      <span className="plastic-index__word plastic-index__word--static">
        {STUDIO_TYPES.join(", ")}
      </span>
    );
  }

  const ease = `cubic-bezier(${EASE_OUT_EXPO.join(", ")})`;
  const wordStyle =
    phase === "exiting"
      ? {
          transform: "translate3d(0, -0.3em, 0)",
          opacity: 0,
          transition: `transform 0.36s ${ease}, opacity 0.36s ${ease}`,
        }
      : phase === "entering"
        ? {
            transform: "translate3d(0, 0.35em, 0)",
            opacity: 0,
            transition: "none",
          }
        : {
            transform: "translate3d(0, 0, 0)",
            opacity: 1,
            transition: `transform 0.36s ${ease}, opacity 0.36s ${ease}`,
          };

  return (
    <span className="plastic-index__type">
      <span className="plastic-index__sizer" aria-hidden="true">
        {STUDIO_TYPES.reduce((longest, type) =>
          type.length > longest.length ? type : longest,
        )}
      </span>
      <span className="plastic-index__word" style={wordStyle}>
        {STUDIO_TYPES[index]}
      </span>
    </span>
  );
}

function PortfolioIndexSlide({
  isActive,
  onOpenProject,
}: {
  isActive: boolean;
  onOpenProject: (projectIndex: number) => void;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={surfaceRef}
      className="h-full w-full flex flex-col bg-background text-foreground relative overflow-hidden"
    >
      {/* A quiet ground: the same wave, at low gain, printed in the page's own
          paper and ink so it follows the theme. The reader can write into it;
          the words keep clean paper around them. */}
      <DitherWave
        surfaceRef={surfaceRef}
        primaryColor="var(--background)"
        secondaryColor="var(--foreground)"
        tertiaryColor="var(--foreground)"
        speed={0.5}
        scale={4}
        downScale={0.5}
        quality="low"
        maxFPS={45}
        composition="field"
        interactive
      />
      <FloatingProjectCards
        projects={HOME_PROJECTS}
        isActive={isActive}
        onOpen={onOpenProject}
      />
      <div
        // The title layer is transparent to the pointer: the windows sit under
        // it, and a full-panel heading must not swallow their clicks.
        className="flex-1 min-h-0 relative z-10 overflow-y-auto overscroll-contain px-6 md:px-12 pointer-events-none"
        data-section-scroll
      >
        <h2 className="plastic-index min-h-full" data-screen-reserve>
          <span className="plastic-index__type-row" aria-hidden="true">
            <RotatingType isActive={isActive} />
          </span>
          <span className="sr-only">{STUDIO_TYPES.join(", ")}.</span>
        </h2>
      </div>
    </div>
  );
}

function readMessageId(data: unknown): string {
  if (typeof data !== "object" || data === null) return "";
  if (!("messageId" in data)) return "";
  const value = data.messageId;
  return typeof value === "string" ? value.trim() : "";
}

function ContactSentPanel({
  sentTo,
  receipt,
  statusRef,
  onWriteAnother,
}: {
  sentTo: string;
  receipt: string;
  statusRef: React.RefObject<HTMLDivElement | null>;
  onWriteAnother: () => void;
}) {
  return (
    <div
      ref={statusRef}
      tabIndex={-1}
      role="status"
      aria-live="polite"
      className="plastic-letter__sent outline-none"
    >
      <p className="plastic-letter__label">Sent</p>
      <p className="plastic-letter__title plastic-letter__title--sent">
        Thank you.
      </p>
      <p className="plastic-letter__lede">
        {sentTo ? (
          <>
            Your message reached us from{" "}
            <span className="text-foreground">{sentTo}</span>.{" "}
          </>
        ) : (
          "Your message reached us. "
        )}
        You&apos;ll get a reply within 48 hours.
      </p>
      {receipt ? (
        <p className="plastic-letter__receipt">
          Reference <span className="text-foreground">{receipt}</span>
        </p>
      ) : null}
      <button type="button" onClick={onWriteAnother} className="plastic-letter__again">
        Write another <span aria-hidden>→</span>
      </button>
    </div>
  );
}

function ContactFields({
  fieldErrors,
  fieldsLocked,
  letter,
  onFieldChange,
}: {
  fieldErrors: Record<string, string>;
  fieldsLocked: boolean;
  letter: ContactLetter;
  onFieldChange: (
    field: "name" | "email" | "message",
    value: string,
  ) => void;
}) {
  return (
    <>
      <div className="plastic-letter__field">
        <label htmlFor="contact-name" className="plastic-letter__label">
          Name
        </label>
        <input
          id="contact-name"
          name="name"
          type="text"
          autoComplete="name"
          required
          className={cn(
            "plastic-letter__input",
            fieldErrors.name && "plastic-letter__input--invalid",
          )}
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={fieldErrors.name ? "contact-name-error" : undefined}
          disabled={fieldsLocked}
          value={letter.name}
          onChange={(e) => onFieldChange("name", e.target.value)}
        />
        {fieldErrors.name && (
          <p id="contact-name-error" className="plastic-field-error" role="alert">
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div className="plastic-letter__field">
        <label htmlFor="contact-email" className="plastic-letter__label">
          Email
        </label>
        <input
          id="contact-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          required
          className={cn(
            "plastic-letter__input",
            fieldErrors.email && "plastic-letter__input--invalid",
          )}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
          disabled={fieldsLocked}
          value={letter.email}
          onChange={(e) => onFieldChange("email", e.target.value)}
        />
        {fieldErrors.email && (
          <p id="contact-email-error" className="plastic-field-error" role="alert">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="plastic-letter__field">
        <label htmlFor="contact-message" className="plastic-letter__label">
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          required
          className={cn(
            "plastic-letter__input plastic-letter__input--area",
            fieldErrors.message && "plastic-letter__input--invalid",
          )}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={
            fieldErrors.message
              ? "contact-message-error contact-message-hint"
              : "contact-message-hint"
          }
          disabled={fieldsLocked}
          value={letter.message}
          onChange={(e) => onFieldChange("message", e.target.value)}
        />
        {fieldErrors.message && (
          <p id="contact-message-error" className="plastic-field-error" role="alert">
            {fieldErrors.message}
          </p>
        )}
        <p id="contact-message-hint" className="plastic-letter__hint">
          Used only to reply to you.{" "}
          <Link href="/privacy" className="plastic-facts__link">
            Read the privacy notice
          </Link>
        </p>
      </div>
    </>
  );
}

const CONTACT_INTEREST_FIELD = contactInterestField;

function shortlistParamFor(ids: readonly string[]): string | null {
  const hash = encodeShortlistHash(ids);
  return hash ? hash.slice("#shortlist=".length) : null;
}

const CONTACT_FIELD_ORDER = ["name", "email", "message"] as const;

type ContactFieldName = (typeof CONTACT_FIELD_ORDER)[number];

type ContactFocusRequest =
  | { kind: "field"; field: ContactFieldName }
  | { kind: "alert" }
  | { kind: "sent" }
  | { kind: "restart" }
  | { kind: "message" };

type ContactCopyView =
  | { kind: "idle" }
  | { kind: "copied" }
  | { kind: "manual" };

interface ContactLocationWithTried extends ContactLocation {
  tried?: string;
}

interface BriefView {
  id: string;
  overflow: boolean;
}

interface ShortlistView {
  insert: string;
  overflow: boolean;
}

interface EarlyLookSeed {
  key: string;
  message: string | null;
}

function focusRequestForFieldErrors(
  errors: Record<string, string>,
): ContactFocusRequest {
  const field = CONTACT_FIELD_ORDER.find((name) => errors[name]);
  return field ? { kind: "field", field } : { kind: "alert" };
}

// The address is the contact's headline: one tap opens a mail client, and a
// second control copies it for the reader who has none.
function ContactSlide({
  isActive,
  interest,
  tryWrite,
  briefId,
  verdictCode,
  shortlist,
  restoredDraft,
  draftReady,
  earlyLook,
  onInterestChange,
  onBriefCleared,
  onShortlistCleared,
}: {
  isActive: boolean;
  interest: ContactInterest;
  tryWrite?: TryWrite;
  briefId?: string;
  verdictCode?: string;
  shortlist: readonly string[];
  restoredDraft: StoredContactDraft | null;
  draftReady: boolean;
  earlyLook: EarlyLookSeed | null;
  onInterestChange: (interest: ContactInterest) => void;
  onBriefCleared: () => void;
  onShortlistCleared: () => void;
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState("");
  const [receipt, setReceipt] = useState("");
  const [letter, setLetter] = useState<ContactLetter>({
    name: "",
    email: "",
    message: "",
  });
  const [canRecover, setCanRecover] = useState(false);
  const [copyHandoff] = useState(() => createContactCopyHandoff());
  const [copyState, setCopyState] = useState<ContactCopyView>({ kind: "idle" });
  const [focusRequest, setFocusRequest] =
    useState<ContactFocusRequest | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const handledFocusRequest = useRef<ContactFocusRequest | null>(null);
  const seededTriedRef = useRef<Set<string>>(new Set());
  const submittingRef = useRef(false);
  const [briefView, setBriefView] = useState<BriefView | null>(null);
  const [draftApplied, setDraftApplied] = useState(false);
  const [draftDiscarded, setDraftDiscarded] = useState(false);
  const [seenRestoredDraft, setSeenRestoredDraft] =
    useState<StoredContactDraft | null | undefined>(undefined);
  const [seenBriefId, setSeenBriefId] = useState<string | undefined>(briefId);
  const [seenVerdictCode, setSeenVerdictCode] = useState<string | undefined>(
    verdictCode,
  );
  const [verdictOverflow, setVerdictOverflow] = useState(false);
  const [shortlistView, setShortlistView] = useState<ShortlistView | null>(null);
  const [seenShortlist, setSeenShortlist] = useState("");
  const [seenEarlyLookKey, setSeenEarlyLookKey] = useState<string | null>(null);
  const fieldsLocked = status === "sending";
  const interestProject = HOME_PROJECTS.find((p) => p.id === interest);
  const draft = contactLetterDraft(letter, interestProject);
  const hasDraft =
    letter.name !== "" || letter.email !== "" || letter.message !== "";
  const [copyInterest, setCopyInterest] = useState(interest);
  if (copyInterest !== interest) {
    setCopyInterest(interest);
    setCopyState({ kind: "idle" });
  }

  const incomingShortlist = composeShortlistLetter(shortlist);
  const shortlistKey = incomingShortlist ?? "";
  let restoredLetter = letter;
  if (draftReady && seenRestoredDraft !== restoredDraft) {
    setSeenRestoredDraft(restoredDraft);
    if (restoredDraft) {
      const current = letter;
      restoredLetter = {
        name: current.name ? current.name : restoredDraft.name,
        email: current.email ? current.email : restoredDraft.email,
        message: current.message ? current.message : restoredDraft.message,
      };
    }
    setDraftApplied(true);
  }

  function seedBrief(letter: ContactLetter): ContactLetter {
    if (seenBriefId !== briefId) {
      setSeenBriefId(briefId);
      const insert = briefId ? tryLetterBriefInsert(briefId) : null;
      if (!briefId || !insert) {
        setBriefView(null);
      } else {
        const result = insertBriefIntoMessage(letter.message, insert);
        setBriefView({ id: briefId, overflow: result.overflow });
        if (result.message !== letter.message) {
          return { ...letter, message: result.message };
        }
      }
    }
    return letter;
  }

  function seedVerdict(letter: ContactLetter): ContactLetter {
    if (seenVerdictCode !== verdictCode) {
      setSeenVerdictCode(verdictCode);
      const result = insertVerdictIntoMessage(letter.message, verdictCode);
      setVerdictOverflow(result.overflow);
      if (result.message !== letter.message) {
        return { ...letter, message: result.message };
      }
    }
    return letter;
  }

  function seedShortlist(letter: ContactLetter): ContactLetter {
    if (seenShortlist !== shortlistKey) {
      setSeenShortlist(shortlistKey);
      if (!incomingShortlist) {
        setShortlistView(null);
      } else {
        const result = insertBriefIntoMessage(letter.message, incomingShortlist);
        setShortlistView({ insert: incomingShortlist, overflow: result.overflow });
        if (result.message !== letter.message) {
          return { ...letter, message: result.message };
        }
      }
    }
    return letter;
  }

  function seedEarlyLook(letter: ContactLetter): ContactLetter {
    if (!draftReady || !earlyLook || seenEarlyLookKey === earlyLook.key) {
      return letter;
    }
    setSeenEarlyLookKey(earlyLook.key);
    if (earlyLook.message !== null && letter.message === "") {
      return { ...letter, message: earlyLook.message };
    }
    return letter;
  }

  const seededLetter = seedShortlist(
    seedVerdict(seedBrief(seedEarlyLook(restoredLetter))),
  );
  if (seededLetter !== letter) setLetter(seededLetter);
  if (seededLetter !== restoredLetter) {
    clearFieldError("message");
    invalidateCopy();
  }

  const activeInsert = briefView ? tryLetterBriefInsert(briefView.id) : null;
  const briefSpan = activeInsert
    ? briefSpanInMessage(letter.message, activeInsert)
    : null;
  const activeShortlistInsert = shortlistView?.insert ?? null;
  const shortlistSpan = activeShortlistInsert
    ? briefSpanInMessage(letter.message, activeShortlistInsert)
    : null;

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function invalidateCopy() {
    copyHandoff.invalidate();
    setCopyState({ kind: "idle" });
  }

  function handleFieldChange(field: ContactFieldName, value: string) {
    setLetter((current) => updateContactLetter(current, field, value));
    setDraftDiscarded(false);
    clearFieldError(field);
    invalidateCopy();
  }

  function handleDiscardDraft() {
    clearContactDraft();
    setLetter({ name: "", email: "", message: "" });
    setFieldErrors({});
    setDraftDiscarded(true);
    setVerdictOverflow(false);
    invalidateCopy();
  }

  function handleClearBrief() {
    if (!activeInsert || !briefSpan) return;
    const insert = activeInsert;
    setLetter((current) => {
      const span = briefSpanInMessage(current.message, insert);
      if (!span) return current;
      const message = clearBriefFromMessage(current.message, span);
      return message === current.message ? current : { ...current, message };
    });
    setBriefView(null);
    setSeenBriefId(undefined);
    copyHandoff.invalidate();
    setCopyState({ kind: "idle" });
    clearFieldError("message");
    onBriefCleared();
    setFocusRequest({ kind: "message" });
  }

  function handleClearShortlist() {
    if (!activeShortlistInsert || !shortlistSpan) return;
    const insert = activeShortlistInsert;
    setLetter((current) => {
      const span = briefSpanInMessage(current.message, insert);
      if (!span) return current;
      const message = clearBriefFromMessage(current.message, span);
      return message === current.message ? current : { ...current, message };
    });
    setShortlistView(null);
    setSeenShortlist(shortlistKey);
    copyHandoff.invalidate();
    setCopyState({ kind: "idle" });
    clearFieldError("message");
    onShortlistCleared();
    setFocusRequest({ kind: "message" });
  }

  function handleCopyLetter() {
    setCopyState({ kind: "idle" });
    copyHandoff.copy(draft, (outcome) => {
      setCopyState({ kind: outcome.kind });
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    setErrorMessage("");
    setFieldErrors({});
    setCanRecover(false);
    invalidateCopy();
    setReceipt("");

    const fd = new FormData(formRef.current!);
    const payload = {
      name: letter.name,
      email: letter.email,
      subject: String(fd.get("subject") ?? "general"),
      interest: String(fd.get("interest") ?? "all") || "all",
      message: letter.message,
    };

    const clientValidation = validateContactFormClient(payload);
    if (clientValidation.errors) {
      const errors = Object.fromEntries(
        Object.entries(clientValidation.errors).map(([key, messages]) => [
          key,
          messages[0] ?? "Invalid value",
        ]),
      );
      setFieldErrors(errors);
      setStatus("error");
      setErrorMessage("Please fix the highlighted fields.");
      setFocusRequest(focusRequestForFieldErrors(errors));
      return;
    }

    setStatus("sending");
    submittingRef.current = true;
    try {
      const result = await submitContactForm(fd);
      if (!result.success) {
        const errors = result.fieldErrors ?? {};
        setFieldErrors(errors);
        setStatus("error");
        setErrorMessage(
          result.error ?? "Something went wrong. Please try again.",
        );
        setCanRecover(true);
        setFocusRequest(focusRequestForFieldErrors(errors));
        return;
      }
      trackEvent("contact_form_submit", {
        interest,
        hasTried: Boolean(tryWrite),
        hasBrief: Boolean(briefId),
        hasShortlist: shortlist.length > 0,
      });
      clearContactDraft();
      setDraftDiscarded(false);
      setSentTo(payload.email);
      setReceipt(readMessageId(result.data));
      setCanRecover(false);
      setLetter({ name: "", email: "", message: "" });
      setStatus("sent");
      formRef.current?.reset();
      setFocusRequest({ kind: "sent" });
    } catch {
      setStatus("error");
      setErrorMessage("Couldn't send right now. Please try again in a moment.");
      setCanRecover(true);
      setFocusRequest({ kind: "alert" });
    } finally {
      submittingRef.current = false;
    }
  }

  function writeAnother() {
    setStatus("idle");
    setSentTo("");
    setReceipt("");
    setCanRecover(false);
    invalidateCopy();
    setLetter({ name: "", email: "", message: "" });
    setErrorMessage("");
    setFieldErrors({});
    setVerdictOverflow(false);
    setFocusRequest({ kind: "restart" });
  }

  useEffect(() => {
    if (!focusRequest || focusRequest === handledFocusRequest.current) return;
    handledFocusRequest.current = focusRequest;
    if (!isActive) return;
    const form = formRef.current;
    if (focusRequest.kind === "sent") {
      statusRef.current?.focus();
      return;
    }
    if (focusRequest.kind === "alert") {
      alertRef.current?.focus();
      return;
    }
    if (focusRequest.kind === "restart") {
      form?.querySelector<HTMLElement>("#contact-name")?.focus();
      return;
    }
    if (focusRequest.kind === "message") {
      const messageField =
        form?.querySelector<HTMLElement>("#contact-message");
      if (messageField && !messageField.hasAttribute("disabled")) {
        messageField.focus();
      }
      return;
    }
    const input = form?.querySelector<HTMLElement>(
      `#contact-${focusRequest.field}`,
    );
    const errorNote = form?.querySelector(
      `#contact-${focusRequest.field}-error`,
    );
    if (input && errorNote && !input.hasAttribute("disabled")) {
      input.focus();
      return;
    }
    alertRef.current?.focus();
  }, [focusRequest, isActive]);

  useEffect(() => {
    if (!draftApplied) return;
    writeContactDraft(undefined, { ...letter, interest });
  }, [draftApplied, interest, letter]);

  useEffect(() => {
    if (!tryWrite || seededTriedRef.current.has(tryWrite.tried)) return;
    seededTriedRef.current.add(tryWrite.tried);
    setLetter((current) => {
      const message = triedLineMessage(current.message, tryWrite.line);
      return message === current.message ? current : { ...current, message };
    });
    setFieldErrors((current) => {
      if (!current.message) return current;
      const next = { ...current };
      delete next.message;
      return next;
    });
    copyHandoff.invalidate();
    setCopyState({ kind: "idle" });
  }, [copyHandoff, tryWrite]);

  useEffect(
    () => () => copyHandoff.invalidate(),
    [copyHandoff],
  );

  useEffect(() => {
    copyHandoff.invalidate();
  }, [copyHandoff, interest]);

  return (
    <div
      className="h-full w-full bg-background overflow-y-auto overscroll-contain"
      data-section-scroll
    >
      <div className="min-h-full flex items-center">
        <div className="plastic-contact w-full max-w-[1180px] mx-auto px-6 md:px-12 py-14">
          <SlideReveal isActive={isActive}>
            <p className="plastic-label">Contact</p>
            <SplitReveal
              as="h2"
              text="Say hello."
              className="plastic-letter__title block"
              delay={60}
              trigger={isActive}
            />
            <p className="plastic-letter__lede">
              Ask about a product, report a bug, or say what you think. One
              person reads every message.
            </p>
            <div className="plastic-contact__direct">
              <a href={`mailto:${CONTACT_EMAIL}`} className="plastic-facts__link">
                {CONTACT_EMAIL}
              </a>
              <a
                href="https://github.com/Fuuurma"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="github.com/Fuuurma (opens in a new tab)"
                className="plastic-facts__link"
              >
                github.com/Fuuurma
              </a>
            </div>
          </SlideReveal>

          <SlideReveal isActive={isActive} delay={0.12}>
            {status === "sent" ? (
              <ContactSentPanel
                sentTo={sentTo}
                receipt={receipt}
                statusRef={statusRef}
                onWriteAnother={writeAnother}
              />
            ) : (
              <form
                ref={formRef}
                onSubmit={handleSubmit}
                className="plastic-letter"
                noValidate
                aria-busy={status === "sending"}
              >
                <input type="hidden" name="subject" value="general" />
                <input type="hidden" name="interest" value={interest} />
                <div className="plastic-letter__topic">
                  <ContactTopic
                    interest={interest}
                    locked={fieldsLocked}
                    interestField={CONTACT_INTEREST_FIELD}
                    onInterestChange={onInterestChange}
                    prefix="About"
                  />
                </div>

                <ContactFields
                  fieldErrors={fieldErrors}
                  fieldsLocked={fieldsLocked}
                  letter={letter}
                  onFieldChange={handleFieldChange}
                />

                {hasDraft || draftDiscarded ? (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {hasDraft ? (
                      <button
                        type="button"
                        onClick={handleDiscardDraft}
                        disabled={fieldsLocked}
                        className="plastic-facts__link min-h-[44px] cursor-pointer py-1 font-mono text-meta uppercase tracking-[0.14em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                      >
                        Discard draft
                      </button>
                    ) : null}
                    <p
                      role="status"
                      aria-live="polite"
                      className="m-0 font-mono text-meta text-foreground/70"
                    >
                      {draftDiscarded ? "Draft discarded." : ""}
                    </p>
                  </div>
                ) : null}

                {briefSpan ? (
                  <div className="mt-3 flex flex-wrap items-start justify-between gap-3 border-t border-foreground/10 pt-3">
                    <p className="m-0 max-w-[52ch] font-mono text-meta leading-relaxed text-foreground/70">
                      The brief goes with the letter you send. It adds no
                      storage beyond your draft.
                    </p>
                    <button
                      type="button"
                      onClick={handleClearBrief}
                      className="plastic-facts__link min-h-[44px] cursor-pointer py-1 font-mono text-meta uppercase tracking-[0.14em]"
                    >
                      Clear brief
                    </button>
                  </div>
                ) : null}
                {briefView?.overflow ? (
                  <p role="status" className="plastic-field-error mt-3">
                    There isn&apos;t room for the brief in a 2000-character
                    letter. Make space, then add it again.
                  </p>
                ) : null}
                {verdictOverflow ? (
                  <p role="status" className="plastic-field-error mt-3">
                    There isn&apos;t room for the verdict in a 2000-character
                    letter. Make space, then add it again.
                  </p>
                ) : null}
                {shortlistSpan ? (
                  <div className="mt-3 flex flex-wrap items-start justify-between gap-3 border-t border-foreground/10 pt-3">
                    <p className="m-0 max-w-[52ch] font-mono text-meta leading-relaxed text-foreground/70">
                      The shortlist goes with the letter you send. It adds no
                      storage beyond your draft.
                    </p>
                    <button
                      type="button"
                      onClick={handleClearShortlist}
                      className="plastic-facts__link min-h-[44px] cursor-pointer py-1 font-mono text-meta uppercase tracking-[0.14em]"
                    >
                      Clear shortlist
                    </button>
                  </div>
                ) : null}
                {shortlistView?.overflow ? (
                  <p role="status" className="plastic-field-error mt-3">
                    There isn&apos;t room for the shortlist in a 2000-character
                    letter. Make space, then add it again.
                  </p>
                ) : null}

                {status === "error" && (
                  <>
                    <p
                      ref={alertRef}
                      role="alert"
                      tabIndex={-1}
                      className="plastic-field-error plastic-form-alert"
                    >
                      {errorMessage}
                      {canRecover && (
                        <>
                          {" "}
                          <a
                            href={contactDraftMailto(draft)}
                            className="plastic-facts__link"
                          >
                            Send this as an email instead
                          </a>
                        </>
                      )}
                    </p>
                    {canRecover && (
                      <ContactCopyActions
                        draft={draft}
                        copyState={copyState}
                        onCopy={handleCopyLetter}
                      />
                    )}
                  </>
                )}

                <button
                  type="submit"
                  disabled={fieldsLocked}
                  className={cn("plastic-send", fieldsLocked && "plastic-send--busy")}
                >
                  <span>{status === "sending" ? "Sending…" : "Send message"}</span>
                  <span aria-hidden className="plastic-send__arrow">
                    →
                  </span>
                </button>

              </form>
            )}
          </SlideReveal>
        </div>
      </div>
    </div>
  );
}

function ContactCopyActions({
  draft,
  copyState,
  onCopy,
}: {
  draft: ContactDraft;
  copyState: ContactCopyView;
  onCopy: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onCopy}
        className="plastic-facts__link mt-3 min-h-6 self-start cursor-pointer py-1 font-mono text-meta uppercase tracking-[0.14em]"
      >
        Copy letter
      </button>
      <p
        role="status"
        aria-live="polite"
        className="mt-2 self-start font-mono text-meta text-foreground"
      >
        {copyState.kind === "copied" && "Letter copied."}
        {copyState.kind === "manual" && "Copy failed. Select the letter below."}
      </p>
      <div className="mt-2 w-full">
        <label
          htmlFor="contact-copy-manual"
          className="block font-mono text-meta uppercase tracking-[0.14em] text-foreground"
        >
          Copy the letter from here
        </label>
        <textarea
          id="contact-copy-manual"
          readOnly
          rows={6}
          value={contactDraftPlainText(draft)}
          onFocus={(event) => event.currentTarget.select()}
          className="mt-2 w-full resize-none border border-foreground/25 bg-transparent p-3 font-mono text-small leading-relaxed text-foreground"
        />
      </div>
    </>
  );
}

function FooterSlide({ isActive }: { isActive: boolean }) {
  return (
    <StudioWaterFooter
      isActive={isActive}
      variant="panel"
      className="h-full w-full"
    />
  );
}

export default function PlasticHome() {
  const { activeIndex, goTo, setFocusHandler } = useSmoothSectionScroll(TOTAL);
  const reduceMotion = useStableReducedMotion();
  const panelRefs = useRef<(HTMLElement | null)[]>([]);
  const preferContactFormFocus = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [contactInterest, setContactInterest] =
    useState<ContactInterest>("all");
  const [contactTryWrite, setContactTryWrite] = useState<
    TryWrite | undefined
  >();
  const [contactBriefId, setContactBriefId] = useState<string | undefined>();
  const [contactVerdictCode, setContactVerdictCode] = useState<
    string | undefined
  >();
  const [contactShortlist, setContactShortlist] = useState<string[]>([]);
  const [restoredContactDraft, setRestoredContactDraft] =
    useState<StoredContactDraft | null>(null);
  const [contactDraftReady, setContactDraftReady] = useState(false);
  const [contactEarlyLook, setContactEarlyLook] =
    useState<EarlyLookSeed | null>(null);
  const contactWasActive = useRef(false);
  const seededContactLocations = useRef<Set<string>>(new Set());
  const announcement = `Section ${activeIndex + 1} of ${TOTAL}: ${sectionLabel(activeIndex)}`;

  const activeReelIndex = reelIndexForSection(activeIndex, HOME_REEL_ITEMS);
  const showReel = activeReelIndex >= 0;

  const navigate = useCallback(
    (index: number, options: GoToOptions = {}) => {
      goTo(index, options);
    },
    [goTo],
  );

  const syncContactLocation = useCallback(
    (index: number) => {
      if (typeof window === "undefined") return;
      const onContact = index === CONTACT_SECTION;
      if (!onContact && !contactWasActive.current) return;
      contactWasActive.current = onContact;
      if (!onContact) {
        queueMicrotask(() => {
          setContactInterest("all");
          setContactTryWrite(undefined);
          setContactVerdictCode(undefined);
          setContactShortlist([]);
        });
      }
      const currentLocation = {
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
      };
      const wantedLocation = contactLocationWithTried(
        currentLocation,
        onContact ? contactTryWrite?.tried : undefined,
      );
      let next = contactLocationUrl(wantedLocation, {
        contact: onContact,
        interest: onContact ? contactInterest : "all",
        brief: onContact ? contactBriefId ?? null : null,
        shortlist: onContact ? shortlistParamFor(contactShortlist) : null,
      });
      if (next === null) {
        const wanted = `${wantedLocation.pathname}${wantedLocation.search}${wantedLocation.hash}`;
        const actual = `${currentLocation.pathname}${currentLocation.search}${currentLocation.hash}`;
        if (wanted !== actual) next = wanted;
      }
      if (next !== null) window.history.replaceState(null, "", next);
    },
    [contactBriefId, contactInterest, contactShortlist, contactTryWrite],
  );

  const navigateToContact = useCallback(() => {
    preferContactFormFocus.current = true;
    setContactInterest("all");
    setContactTryWrite(undefined);
    setContactBriefId(undefined);
    setContactVerdictCode(undefined);
    setContactShortlist([]);
    navigate(CONTACT_SECTION, { force: true, focus: true });
  }, [navigate]);

  const handleContactInterestChange = useCallback((nextInterest: ContactInterest) => {
    const parsed = CONTACT_INTEREST_FIELD.safeParse(nextInterest);
    if (parsed.success && parsed.data !== undefined) {
      setContactInterest(parsed.data);
    }
  }, []);

  const handleContactBriefCleared = useCallback(() => {
    setContactBriefId(undefined);
    if (typeof window === "undefined") return;
    const current = {
      pathname: window.location.pathname,
      search: window.location.search,
      hash: window.location.hash,
    };
    const next = contactLocationUrl(current, {
      contact: true,
      interest: contactInterest,
      brief: null,
      shortlist: shortlistParamFor(contactShortlist),
    });
    if (next !== null) window.history.replaceState(null, "", next);
  }, [contactInterest, contactShortlist]);

  const handleContactShortlistCleared = useCallback(() => {
    setContactShortlist([]);
    if (typeof window === "undefined") return;
    const current = {
      pathname: window.location.pathname,
      search: window.location.search,
      hash: window.location.hash,
    };
    const next = contactLocationUrl(current, {
      contact: true,
      interest: contactInterest,
      shortlist: null,
    });
    if (next !== null) window.history.replaceState(null, "", next);
  }, [contactInterest]);

  useEffect(() => {
    const root = rootRef.current;
    root?.removeAttribute("inert");
    root?.removeAttribute("aria-hidden");
    const fallback = document.getElementById("home-entry-fallback");
    if (!fallback) return;
    const active = document.activeElement;
    const hadFocus = fallback.contains(active);
    const action =
      active instanceof HTMLElement ? active.dataset.entryAction : undefined;
    fallback.hidden = true;
    if (hadFocus) {
      const match =
        action === "projects" || action === "contact"
          ? root?.querySelector<HTMLElement>(
              `[data-entry-action="${action}"]`,
            )
          : null;
      (match ?? panelRefs.current[0])?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    setFocusHandler((index) => {
      if (index === CONTACT_SECTION && preferContactFormFocus.current) {
        preferContactFormFocus.current = false;
        const nameField = document.getElementById("contact-name");
        if (nameField) {
          nameField.focus({ preventScroll: true });
          return;
        }
      }
      panelRefs.current[index]?.focus({ preventScroll: true });
    });
    return () => setFocusHandler(null);
  }, [setFocusHandler]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    document.documentElement.setAttribute("data-plastic-home", "true");
    return () => {
      document.body.style.overflow = "";
      document.documentElement.removeAttribute("data-plastic-home");
    };
  }, []);

  useEffect(() => {
    const handleHomeReset = () => navigate(0, { force: true, focus: true });
    window.addEventListener(HOME_RESET_EVENT, handleHomeReset);
    return () => window.removeEventListener(HOME_RESET_EVENT, handleHomeReset);
  }, [navigate]);

  useEffect(() => {
    const applyContactLink = () => {
      const location: ContactLocationWithTried = parseContactLocation(
        {
          search: new URLSearchParams(window.location.search),
          hash: window.location.hash,
        },
        CONTACT_INTEREST_FIELD,
      );
      if (!location.contact) {
        setContactInterest("all");
        setContactTryWrite(undefined);
        setContactBriefId(undefined);
        setContactVerdictCode(undefined);
        setContactShortlist([]);
        setContactEarlyLook(null);
        return;
      }
      const tried =
        location.tried ?? triedFromContactHash(window.location.hash);
      const write = tryWriteForTried(tried ?? "");
      setContactInterest(location.interest);
      setContactTryWrite(write);
      setContactBriefId(tryLetterBriefIdFromHash(window.location.hash));
      setContactVerdictCode(
        verdictCodeFromContactHash(window.location.hash) ?? undefined,
      );
      setContactShortlist(shortlistIdsFromContactHash(window.location.hash));
      const search = new URLSearchParams(window.location.search);
      search.delete("interest");
      const seededAt = JSON.stringify([
        window.location.pathname,
        [...search.entries()].sort(),
        location.interest,
        tried ?? "",
        tryLetterBriefIdFromHash(window.location.hash) ?? "",
        verdictCodeFromContactHash(window.location.hash) ?? "",
        shortlistIdsFromContactHash(window.location.hash),
      ]);
      setContactEarlyLook({
        key: seededAt,
        message: earlyLookMessage(
          HOME_PROJECTS.find((project) => project.id === location.interest),
        ),
      });
      if (!seededContactLocations.current.has(seededAt)) {
        seededContactLocations.current.add(seededAt);
        const hash = window.location.hash;
        const carriers = new URLSearchParams(
          hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "",
        );
        trackEvent("contact_letter_seeded", {
          interest: location.interest,
          hasTried: carriers.has("tried"),
          hasBrief: carriers.has("brief"),
          hasShortlist: carriers.has("shortlist"),
        });
      }
      preferContactFormFocus.current = true;
      navigate(CONTACT_SECTION, { force: true, focus: true });
    };
    applyContactLink();
    window.addEventListener("hashchange", applyContactLink);
    window.addEventListener("popstate", applyContactLink);
    return () => {
      window.removeEventListener("hashchange", applyContactLink);
      window.removeEventListener("popstate", applyContactLink);
    };
  }, [navigate]);

  useEffect(() => {
    const applyContactDraft = () => {
      const stored = readContactDraft();
      setRestoredContactDraft(stored);
      setContactDraftReady(true);
      if (!stored) return;
      const hash = window.location.hash;
      const hashParams = new URLSearchParams(
        hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "",
      );
      const hasExplicitInterest =
        hashParams.has("interest") ||
        new URLSearchParams(window.location.search).has("interest");
      if (!hasExplicitInterest) {
        setContactInterest(stored.interest);
      }
    };
    applyContactDraft();
  }, []);

  // Declared after the effect that reads the incoming contact link: effects
  // run in order, and on mount this one sees section 0 — the deep link must be
  // claimed before outgoing section state syncs the URL.
  useEffect(() => {
    syncContactLocation(activeIndex);
  }, [activeIndex, syncContactLocation]);

  const handleReelSelect = (reelIndex: number) => {
    const target = HOME_REEL_ITEMS[reelIndex];
    if (!target) return;
    if (target.sectionIndex === CONTACT_SECTION) {
      navigateToContact();
      return;
    }
    navigate(target.sectionIndex, { force: true, focus: true });
  };

  return (
    <div
      ref={rootRef}
      className="plastic-home fixed inset-0 z-10 flex flex-col bg-background text-foreground overflow-hidden"
      aria-label="Furma.tech portfolio"
      aria-describedby="home-nav-instructions"
      inert
      aria-hidden="true"
    >
      <p id="home-nav-instructions" className="sr-only">
        Immersive portfolio. Use arrow keys or Page Up and Page Down to move
        between sections. Press Escape to focus the site header. Scroll or swipe
        also moves between sections.
      </p>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {activeIndex !== HOME_SECTION.hero &&
        (showReel && activeReelIndex >= 0 ? (
          <SectionReelBar
            items={HOME_REEL_ITEMS}
            activeReelIndex={activeReelIndex}
            onSelect={handleReelSelect}
            onBrandReset={() => navigate(0, { force: true, focus: true })}
          />
        ) : (
          <StudioChrome
            onBrandReset={() => navigate(0, { force: true, focus: true })}
          />
        ))}

      {/* `clip`, not `hidden`: an overflow-hidden box is still a scroll
          container, and focusing the theme control in the hero scrolled it 401px
          out of place. A clipped box cannot be scrolled at all. */}
      <div className="relative flex-1 min-h-0 overflow-clip">
        <ScrollProgress activeIndex={activeIndex} total={TOTAL} />

        <div className="absolute inset-0">
          {SECTIONS.map((section, i) => {
            const isActive = i === activeIndex;
            const isPast = i < activeIndex;
            const translateY = isActive ? 0 : isPast ? -100 : 100;
            const label = sectionLabel(i);

            return (
              <section
                key={section.id}
                ref={(el) => {
                  panelRefs.current[i] = el;
                }}
                id={
                  section.type === "contact"
                    ? "contact"
                    : `home-section-${section.id}`
                }
                tabIndex={-1}
                aria-label={`${label}, section ${i + 1} of ${TOTAL}`}
                aria-hidden={!isActive}
                inert={isActive ? undefined : true}
                className={cn(
                  "plastic-home__panel absolute inset-0 outline-none",
                  !reduceMotion &&
                    "transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                )}
                style={{
                  transform: `translateY(${translateY}%)`,
                  opacity: isActive ? 1 : 0,
                  pointerEvents: isActive ? "auto" : "none",
                }}
              >
                {section.type === "hero" && (
                  <HeroSlide
                    onEnterWork={() => {
                      trackEvent("home_entry_action", { action: "projects" });
                      navigate(1, { force: true, focus: true });
                    }}
                    onContact={() => {
                      trackEvent("home_entry_action", { action: "contact" });
                      navigateToContact();
                    }}
                  />
                )}
                {section.type === "portfolio-index" && (
                  <PortfolioIndexSlide
                    isActive={isActive}
                    onOpenProject={(projectIndex) => {
                      const product = HOME_PROJECTS[projectIndex]?.id;
                      if (product) {
                        trackEvent("home_product_open", { product });
                      }
                      navigate(FIRST_PROJECT_SECTION + projectIndex, {
                        force: true,
                        focus: true,
                      });
                    }}
                  />
                )}
                {section.type === "project" &&
                  (() => {
                    const project = HOME_PROJECTS.find(
                      (p) => p.id === section.id,
                    )!;
                    const pIndex = HOME_PROJECTS.indexOf(project);
                    return (
                      <PlasticProjectSlide
                        project={project}
                        index={pIndex}
                        total={HOME_PROJECTS.length}
                        HeroVisual={PROJECT_HERO_MAP[section.id]}
                        isActive={isActive}
                      />
                    );
                  })()}
                {section.type === "contact" && (
                  <ContactSlide
                    isActive={isActive}
                    interest={contactInterest}
                    tryWrite={contactTryWrite}
                    briefId={contactBriefId}
                    verdictCode={contactVerdictCode}
                    shortlist={contactShortlist}
                    restoredDraft={restoredContactDraft}
                    draftReady={contactDraftReady}
                    earlyLook={contactEarlyLook}
                    onInterestChange={handleContactInterestChange}
                    onBriefCleared={handleContactBriefCleared}
                    onShortlistCleared={handleContactShortlistCleared}
                  />
                )}
                {section.type === "footer" && (
                  <FooterSlide isActive={isActive} />
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
