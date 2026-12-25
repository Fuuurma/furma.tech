"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  buildBloxsOwnPieceMarkdown,
  checkBloxsOwnPiece,
  type BloxsOwnPieceCheck,
  type BloxsOwnPieceInput,
} from "@/lib/bloxs-own-piece";
import { trackEvent } from "@/lib/track-event";

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const INPUT_CLASS = [
  "mt-2 block w-full border border-foreground/25 bg-background px-3 py-2",
  "font-sans text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const STATUS_CLASS =
  "m-0 font-sans text-small leading-relaxed text-foreground/80";

const META_CLASS =
  "m-0 font-mono text-meta leading-relaxed text-foreground/65";

interface OwnPieceField {
  key: keyof BloxsOwnPieceInput;
  id: string;
  label: string;
  multiline: boolean;
}

const FIELDS: readonly OwnPieceField[] = [
  {
    key: "piece",
    id: "bloxs-own-field-piece",
    label: "Piece",
    multiline: false,
  },
  {
    key: "source",
    id: "bloxs-own-field-source",
    label: "Named source",
    multiline: false,
  },
  {
    key: "licence",
    id: "bloxs-own-field-licence",
    label: "Licence",
    multiline: false,
  },
  {
    key: "mechanics",
    id: "bloxs-own-field-mechanics",
    label: "Mechanics studied",
    multiline: true,
  },
  {
    key: "notTaken",
    id: "bloxs-own-field-not-taken",
    label: "Deliberately not taken",
    multiline: true,
  },
];

const EMPTY_INPUT: BloxsOwnPieceInput = {
  piece: "",
  source: "",
  licence: "",
  mechanics: "",
  notTaken: "",
};

export type BloxsOwnPieceCopyState = "idle" | "copied" | "error";

export type BloxsRoomCopyState =
  | "idle"
  | "pending"
  | "copied"
  | "manual"
  | "error";

export type BloxsLetterCopyState = "idle" | "pending" | "error";

export interface BloxsOwnPieceViewProps {
  input: BloxsOwnPieceInput;
  checked: BloxsOwnPieceCheck | null;
  copyState: BloxsOwnPieceCopyState;
  roomCopy: BloxsRoomCopyState;
  roomLink: string | null;
  letterCopy: BloxsLetterCopyState;
  letterParagraph: string | null;
  letterHref: string | null;
  onEdit: (key: keyof BloxsOwnPieceInput, value: string) => void;
  onCheck: () => void;
  onCopy: () => void;
  onCopyRoomLink: () => void;
  onAddToLetter: (event: ReactMouseEvent<HTMLAnchorElement>) => void;
}

export function BloxsOwnPieceView({
  input,
  checked,
  copyState,
  roomCopy,
  roomLink,
  letterCopy,
  letterParagraph,
  letterHref,
  onEdit,
  onCheck,
  onCopy,
  onCopyRoomLink,
  onAddToLetter,
}: BloxsOwnPieceViewProps) {
  const ready = checked?.verdict === "ready";
  const canTravel = checked !== null && input.piece.trim() !== "";

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Your own piece</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          The same record with your piece: where it was studied from, the
          licence you know it under, what you learned and what you left behind.
          The check only measures the record. Nothing is saved or sent.
        </p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onCheck();
        }}
      >
        <div className="grid gap-5 p-5 md:p-6 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <div
              key={field.key}
              className={field.multiline ? "min-w-0 sm:col-span-2" : "min-w-0"}
            >
              <label htmlFor={field.id} className="plastic-label block">
                {field.label}
              </label>
              {field.multiline ? (
                <textarea
                  id={field.id}
                  rows={3}
                  value={input[field.key]}
                  onChange={(event) => onEdit(field.key, event.target.value)}
                  className={INPUT_CLASS}
                />
              ) : (
                <input
                  id={field.id}
                  type="text"
                  value={input[field.key]}
                  onChange={(event) => onEdit(field.key, event.target.value)}
                  className={INPUT_CLASS}
                />
              )}
            </div>
          ))}
        </div>
        <div className="border-t border-foreground/10 p-5 md:p-6">
          <button type="submit" className={BUTTON_CLASS}>
            Check my record
          </button>
        </div>
      </form>
      <div className="border-t border-foreground/10 p-5 md:p-6">
        <div role="status" aria-live="polite" className="min-h-[1.6em]">
          {checked === null ? (
            <p className={`${STATUS_CLASS} text-foreground/65`}>
              Nothing checked yet.
            </p>
          ) : checked.verdict === "ready" ? (
            <p className={STATUS_CLASS}>
              Record complete: every field is named.
            </p>
          ) : (
            <>
              <p className={STATUS_CLASS}>
                Record incomplete: these gaps block it.
              </p>
              <ul className="m-0 mt-3 list-disc space-y-2 pl-5 font-sans text-small leading-relaxed text-foreground/80">
                {checked.gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onCopy}
            disabled={!ready}
            className={`${BUTTON_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Copy record as Markdown
          </button>
          {copyState === "copied" ? (
            <p role="status" className={META_CLASS}>
              Record copied.
            </p>
          ) : null}
          {copyState === "error" ? (
            <p role="alert" className={`${META_CLASS} text-foreground`}>
              Copy failed.
            </p>
          ) : null}
        </div>
        {canTravel ? (
          <div className="mt-5 border-t border-foreground/10 pt-5">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onCopyRoomLink}
                disabled={roomCopy === "pending"}
                className={`${BUTTON_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {roomCopy === "pending" ? "Copying…" : "Copy room link"}
              </button>
              {letterHref ? (
                <a
                  href={letterHref}
                  onClick={onAddToLetter}
                  aria-disabled={letterCopy === "pending"}
                  className={`${BUTTON_CLASS} ${
                    letterCopy === "pending"
                      ? "cursor-not-allowed opacity-50"
                      : ""
                  }`}
                >
                  Add verdict to my letter
                </a>
              ) : null}
              {roomCopy === "copied" ? (
                <p role="status" className={META_CLASS}>
                  Room link copied.
                </p>
              ) : null}
              {roomCopy === "manual" ? (
                <p role="alert" className={`${META_CLASS} text-foreground`}>
                  Copy failed. Select the room link below.
                </p>
              ) : null}
              {roomCopy === "error" ? (
                <p role="alert" className={`${META_CLASS} text-foreground`}>
                  Copy failed.
                </p>
              ) : null}
              {letterCopy === "error" ? (
                <p role="alert" className={`${META_CLASS} text-foreground`}>
                  Copy failed — select the paragraph below and paste it into
                  your letter.
                </p>
              ) : null}
            </div>
            {roomCopy === "manual" && roomLink !== null ? (
              <input
                readOnly
                value={roomLink}
                onFocus={(event) => event.currentTarget.select()}
                aria-label="Copy the room link from here"
                className={`${INPUT_CLASS} mt-3`}
              />
            ) : null}
            {letterCopy === "error" && letterParagraph !== null ? (
              <textarea
                readOnly
                rows={3}
                value={letterParagraph}
                onFocus={(event) => event.currentTarget.select()}
                aria-label="Copy the letter paragraph from here"
                className={`${INPUT_CLASS} mt-3`}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function BloxsOwnPiece() {
  const [input, setInput] = useState<BloxsOwnPieceInput>(EMPTY_INPUT);
  const [checked, setChecked] = useState<BloxsOwnPieceCheck | null>(null);
  const [copyState, setCopyState] =
    useState<BloxsOwnPieceCopyState>("idle");
  const [roomCopy, setRoomCopy] = useState<BloxsRoomCopyState>("idle");
  const [roomLink, setRoomLink] = useState<string | null>(null);
  const [letterCopy, setLetterCopy] = useState<BloxsLetterCopyState>("idle");
  const [letterParagraph, setLetterParagraph] = useState<string | null>(null);
  const [letterHref, setLetterHref] = useState<string | null>(null);
  const roomBusyRef = useRef(false);
  const letterBusyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void import("@/lib/try-takeaway").then((module) => {
      if (!cancelled) {
        setLetterHref(module.tryLetterBriefHref("bloxs"));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const edit = (key: keyof BloxsOwnPieceInput, value: string) => {
    setInput((current) => ({ ...current, [key]: value }));
    setChecked(null);
    setCopyState("idle");
    setRoomCopy("idle");
    setRoomLink(null);
    setLetterCopy("idle");
    setLetterParagraph(null);
  };

  const handleCheck = () => {
    const result = checkBloxsOwnPiece(input);
    setChecked(result);
    setCopyState("idle");
    setRoomCopy("idle");
    setRoomLink(null);
    setLetterCopy("idle");
    setLetterParagraph(null);
    trackEvent("byo_piece_checked", {
      product: "bloxs",
      verdict: result.verdict,
    });
  };

  const handleCopy = () => {
    if (checked?.verdict !== "ready") {
      return;
    }
    const markdown = buildBloxsOwnPieceMarkdown(input);
    const clipboard =
      typeof navigator === "undefined" ? undefined : navigator.clipboard;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      setCopyState("error");
      return;
    }
    let pending: Promise<void>;
    try {
      pending = clipboard.writeText(markdown);
    } catch {
      setCopyState("error");
      return;
    }
    void Promise.resolve(pending).then(
      () => setCopyState("copied"),
      () => setCopyState("error"),
    );
  };

  const handleCopyRoomLink = () => {
    if (roomBusyRef.current || checked === null) return;
    roomBusyRef.current = true;
    setRoomCopy("pending");
    void (async () => {
      try {
        const { buildBloxsEvaluationRoomHref } = await import(
          "@/lib/bloxs-verdict-travel"
        );
        const href = buildBloxsEvaluationRoomHref(input);
        if (href === null || typeof window === "undefined") {
          setRoomLink(null);
          setRoomCopy("error");
          return;
        }
        const absolute = `${window.location.origin}${href}`;
        setRoomLink(absolute);
        const clipboard =
          typeof navigator === "undefined" ? undefined : navigator.clipboard;
        if (!clipboard || typeof clipboard.writeText !== "function") {
          setRoomCopy("manual");
          return;
        }
        let pending: Promise<void>;
        try {
          pending = clipboard.writeText(absolute);
        } catch {
          setRoomCopy("manual");
          return;
        }
        await pending;
        setRoomCopy("copied");
        trackEvent("evaluation_room_copy", { products: 1 });
      } catch {
        setRoomCopy("manual");
      } finally {
        roomBusyRef.current = false;
      }
    })();
  };

  const handleAddToLetter = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (letterBusyRef.current) return;
    if (letterCopy === "error" && letterHref !== null) {
      window.location.assign(letterHref);
      return;
    }
    letterBusyRef.current = true;
    setLetterCopy("pending");
    void (async () => {
      try {
        const [{ composeBloxsVerdictParagraph }, { tryLetterBriefHref }] =
          await Promise.all([
            import("@/lib/bloxs-verdict-travel"),
            import("@/lib/try-takeaway"),
          ]);
        const paragraph = composeBloxsVerdictParagraph(input, checked);
        const href = tryLetterBriefHref("bloxs");
        if (paragraph === null || href === null) {
          setLetterCopy("error");
          return;
        }
        setLetterParagraph(paragraph);
        const clipboard =
          typeof navigator === "undefined" ? undefined : navigator.clipboard;
        if (!clipboard || typeof clipboard.writeText !== "function") {
          setLetterCopy("error");
          return;
        }
        await clipboard.writeText(paragraph);
        window.location.assign(href);
      } catch {
        setLetterCopy("error");
      } finally {
        letterBusyRef.current = false;
      }
    })();
  };

  return (
    <BloxsOwnPieceView
      input={input}
      checked={checked}
      copyState={copyState}
      roomCopy={roomCopy}
      roomLink={roomLink}
      letterCopy={letterCopy}
      letterParagraph={letterParagraph}
      letterHref={letterHref}
      onEdit={edit}
      onCheck={handleCheck}
      onCopy={handleCopy}
      onCopyRoomLink={handleCopyRoomLink}
      onAddToLetter={handleAddToLetter}
    />
  );
}
