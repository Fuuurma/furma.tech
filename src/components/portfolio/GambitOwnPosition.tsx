"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import {
  GAMBIT_CARDS,
  type GambitCard,
  type PieceType,
} from "@/lib/gambit-turn";
import {
  BOARD_FILES,
  BOARD_RANKS,
  describeOwnPositionMove,
  legalDestinations,
  type BoardSquare,
} from "@/lib/gambit-own-position";
import { trackEvent } from "@/lib/track-event";

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const GLYPHS: Record<PieceType, string> = {
  king: "♔",
  queen: "♕",
  rook: "♖",
  bishop: "♗",
  knight: "♘",
  pawn: "♙",
};

const DISPLAY_RANKS = [...BOARD_RANKS].reverse();

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

interface GambitOwnPositionViewProps {
  readonly card: GambitCard;
  readonly placed: BoardSquare | null;
  readonly playedTo: BoardSquare | null;
  readonly hydrated: boolean;
  readonly onChooseCard: (cardId: string) => void;
  readonly onPlace: (square: BoardSquare) => void;
  readonly onPlay: (square: BoardSquare) => void;
  readonly onReset: () => void;
  readonly onCopyPosition?: () => void;
  readonly copyStatus?: string;
  readonly copyPending?: boolean;
  readonly firstCardRef?: RefObject<HTMLButtonElement | null>;
  readonly firstDestinationRef?: RefObject<HTMLButtonElement | null>;
  readonly resetButtonRef?: RefObject<HTMLButtonElement | null>;
}

function statusText(
  card: GambitCard,
  placed: BoardSquare | null,
  playedTo: BoardSquare | null,
  destinationCount: number,
): string {
  if (placed !== null && playedTo !== null) {
    return describeOwnPositionMove(card, placed, playedTo);
  }
  if (placed !== null) {
    return `${card.title}. ${card.pieceType} on ${placed}: ${destinationCount} squares this card allows. Choose one.`;
  }
  return `${card.title}. Choose a square for the ${card.pieceType}.`;
}

export function GambitOwnPositionView({
  card,
  placed,
  playedTo,
  hydrated,
  onChooseCard,
  onPlace,
  onPlay,
  onReset,
  onCopyPosition,
  copyStatus = "",
  copyPending = false,
  firstCardRef,
  firstDestinationRef,
  resetButtonRef,
}: GambitOwnPositionViewProps) {
  const destinations =
    placed === null ? [] : legalDestinations(card.pieceType, placed);
  const pieceSquare = playedTo ?? placed;

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Your own position</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Pick a card, place its piece on any square, then play one move the
          card allows. This is arithmetic on an empty board: no opponent, no
          capture, no check, and nothing is saved.
        </p>
      </div>
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
        <div className="min-w-0 p-5 md:p-6">
          <div
            role="group"
            aria-label="Own position board, files a to h, ranks 1 to 8"
            className="grid w-full max-w-[480px] grid-cols-8 border border-foreground/25"
          >
            {DISPLAY_RANKS.flatMap((rank) =>
              BOARD_FILES.map((file) => {
                const square = `${file}${rank}` as BoardSquare;
                const fileIndex = BOARD_FILES.indexOf(file);
                const shaded = (fileIndex + Number(rank)) % 2 === 0;
                const isDestination =
                  playedTo === null && destinations.includes(square);
                const showsPiece = square === pieceSquare;
                const interactive =
                  hydrated &&
                  playedTo === null &&
                  (placed === null || isDestination);
                const label =
                  placed === null
                    ? `Place ${card.pieceType} on ${square}`
                    : `Play ${card.pieceType} from ${placed} to ${square}`;
                const cellClass = [
                  "relative flex aspect-square items-center justify-center border-foreground/10",
                  shaded ? "bg-foreground/5" : "",
                  isDestination ? "ring-1 ring-inset ring-foreground/50" : "",
                  square === playedTo ? "bg-foreground/15" : "",
                ].join(" ");
                const content = (
                  <>
                    <span
                      aria-hidden
                      className="plastic-label absolute left-1 top-1 text-[10px] text-foreground/50"
                    >
                      {square}
                    </span>
                    {showsPiece ? (
                      <span
                        aria-hidden
                        className="text-[clamp(20px,6vw,32px)] leading-none"
                      >
                        {GLYPHS[card.pieceType]}
                      </span>
                    ) : null}
                    {isDestination ? (
                      <span
                        aria-hidden
                        className="h-2 w-2 rounded-full bg-foreground/70"
                      />
                    ) : null}
                  </>
                );
                return interactive ? (
                  <button
                    key={square}
                    ref={
                      isDestination && destinations[0] === square
                        ? firstDestinationRef
                        : undefined
                    }
                    type="button"
                    onClick={() =>
                      placed === null ? onPlace(square) : onPlay(square)
                    }
                    aria-label={label}
                    className={`${cellClass} cursor-pointer hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground`}
                  >
                    {content}
                  </button>
                ) : (
                  <div key={square} className={cellClass}>
                    {content}
                  </div>
                );
              }),
            )}
          </div>
          <p className="plastic-label m-0 mt-3 text-foreground/60">
            Empty board: only the card piece and the squares it reaches.
          </p>
        </div>
        <div className="min-w-0 border-t border-foreground/10 p-5 md:p-6 lg:border-l lg:border-t-0">
          <p className="plastic-label m-0 text-foreground/55">Choose a card</p>
          {hydrated ? (
            <div
              role="group"
              aria-label="Choose a Gambit card"
              className="mt-3 flex flex-col gap-2"
            >
              {GAMBIT_CARDS.map((entry, index) => {
                const chosen = entry.id === card.id;
                return (
                  <button
                    key={entry.id}
                    ref={index === 0 ? firstCardRef : undefined}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => onChooseCard(entry.id)}
                    className={`${BUTTON_CLASS} ${
                      chosen ? "border-foreground/60 bg-foreground/5" : ""
                    }`}
                  >
                    <span aria-hidden className="mr-2 text-[18px]">
                      {GLYPHS[entry.pieceType]}
                    </span>
                    {entry.title}
                  </button>
                );
              })}
            </div>
          ) : null}
          <p className="font-sans text-body leading-relaxed m-0 mt-4 text-foreground/75">
            {card.title}. Place the {card.pieceType} anywhere, then pick a
            highlighted square.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 p-5 md:p-6">
        <p
          role="status"
          aria-live="polite"
          className="font-sans text-small leading-relaxed m-0 min-h-[1.6em] flex-1 text-foreground/75"
        >
          {statusText(card, placed, playedTo, destinations.length)}
        </p>
        {hydrated && placed !== null && onCopyPosition !== undefined ? (
          <button
            type="button"
            onClick={onCopyPosition}
            disabled={copyPending}
            className={BUTTON_CLASS}
          >
            Copy position link
          </button>
        ) : null}
        {hydrated && placed !== null ? (
          <button
            ref={resetButtonRef}
            type="button"
            onClick={onReset}
            className={BUTTON_CLASS}
          >
            Set another position
          </button>
        ) : null}
        {hydrated && placed !== null && onCopyPosition !== undefined ? (
          <p
            role="status"
            aria-live="polite"
            className="font-sans text-small leading-relaxed m-0 min-h-[1.6em] basis-full text-foreground/75"
          >
            {copyStatus}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function GambitOwnPosition() {
  const hydrated = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const [cardId, setCardId] = useState<string>(GAMBIT_CARDS[0].id);
  const [placed, setPlaced] = useState<BoardSquare | null>(null);
  const [playedTo, setPlayedTo] = useState<BoardSquare | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const [copyPending, setCopyPending] = useState(false);
  const firstCardRef = useRef<HTMLButtonElement>(null);
  const firstDestinationRef = useRef<HTMLButtonElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const interactedRef = useRef(false);
  const copyPendingRef = useRef(false);
  const card =
    GAMBIT_CARDS.find((entry) => entry.id === cardId) ?? GAMBIT_CARDS[0];

  useEffect(() => {
    let active = true;
    void import("@/lib/gambit-position-link")
      .then((positionLink) => {
        if (!active || interactedRef.current) return;
        const restored = positionLink.decodeGambitPosition(window.location.hash);
        if (!restored) return;
        setCardId(restored.cardId);
        setPlaced(restored.placed);
        setPlayedTo(restored.playedTo);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const chooseCard = (id: string) => {
    interactedRef.current = true;
    setCopyStatus("");
    setCardId(id);
    setPlaced(null);
    setPlayedTo(null);
  };

  const place = (square: BoardSquare) => {
    if (playedTo !== null) return;
    interactedRef.current = true;
    setCopyStatus("");
    setPlaced(square);
    setPlayedTo(null);
    requestAnimationFrame(() => firstDestinationRef.current?.focus());
  };

  const play = (square: BoardSquare) => {
    if (placed === null || playedTo !== null) return;
    if (!legalDestinations(card.pieceType, placed).includes(square)) return;
    interactedRef.current = true;
    setCopyStatus("");
    setPlayedTo(square);
    trackEvent("gambit_own_position_move", { card: cardId });
    requestAnimationFrame(() => resetButtonRef.current?.focus());
  };

  const reset = () => {
    interactedRef.current = true;
    setCopyStatus("");
    setCardId(GAMBIT_CARDS[0].id);
    setPlaced(null);
    setPlayedTo(null);
    requestAnimationFrame(() => firstCardRef.current?.focus());
  };

  const copyPosition = async () => {
    if (copyPendingRef.current || placed === null) return;
    let hash: string | null = null;
    try {
      const positionLink = await import("@/lib/gambit-position-link");
      hash = positionLink.encodeGambitPosition({ cardId, placed, playedTo });
    } catch {
      hash = null;
    }
    if (hash === null) {
      setCopyStatus("Copy failed. Try again.");
      return;
    }
    const clipboard = navigator.clipboard;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      setCopyStatus("Copy failed. Try again.");
      return;
    }
    copyPendingRef.current = true;
    setCopyPending(true);
    setCopyStatus("");
    try {
      await clipboard.writeText(
        `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`,
      );
      setCopyStatus("Position link copied.");
    } catch {
      setCopyStatus("Copy failed. Try again.");
    } finally {
      copyPendingRef.current = false;
      setCopyPending(false);
    }
  };

  return (
    <GambitOwnPositionView
      card={card}
      placed={placed}
      playedTo={playedTo}
      hydrated={hydrated}
      onChooseCard={chooseCard}
      onPlace={place}
      onPlay={play}
      onReset={reset}
      onCopyPosition={() => void copyPosition()}
      copyStatus={copyStatus}
      copyPending={copyPending}
      firstCardRef={firstCardRef}
      firstDestinationRef={firstDestinationRef}
      resetButtonRef={resetButtonRef}
    />
  );
}
