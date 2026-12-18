import { GAMBIT_CARDS } from "#gambit-turn";

export const GAMBIT_RULE_SHEET_FILENAME = "gambit-deck-rule-sheet.md";

const TURN_LOG_LINES = 6;

export function buildGambitRuleSheet(): string {
  const cards = GAMBIT_CARDS.map((card, index) =>
    [
      `## ${index + 1}. ${card.title}`,
      "",
      `- Piece type: ${card.pieceType}`,
      `- Card text: ${card.description}`,
    ].join("\n"),
  ).join("\n\n");

  const turnLog = Array.from(
    { length: TURN_LOG_LINES },
    (_, index) => `${index + 1}. ______`,
  ).join("\n");

  return [
    "# Gambit Deck rule sheet",
    "",
    `One page for a live session: all ${GAMBIT_CARDS.length} cards, the one-piece rule, and a turn log to fill in by hand.`,
    "",
    "A drawn card limits the whole turn to that one piece type: move one piece of the card's type, once, then end the turn.",
    "",
    cards,
    "",
    "## Turn log",
    "",
    turnLog,
    "",
    "## Live beta",
    "",
    "The Gambit Deck beta is the live game, opened from the Gambit Deck case page. Play a hand as a guest, no account needed.",
    "",
  ].join("\n");
}
