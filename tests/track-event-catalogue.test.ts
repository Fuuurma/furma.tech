import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { TRACKED_EVENTS } from "../src/lib/track-event.ts";

const SOURCE_FILES = [
  "src/components/portfolio/BloxsPieceSource.tsx",
  "src/components/portfolio/RenfeOwnTimes.tsx",
  "src/components/portfolio/TttHandout.tsx",
  "src/components/portfolio/BloxsProvenance.tsx",
  "src/components/portfolio/QArtPrintSheet.tsx",
  "src/components/portfolio/GambitChallengeNote.tsx",
  "src/components/portfolio/GambitRuleSheet.tsx",
  "src/components/portfolio/TryShortlistLink.tsx",
  "src/components/portfolio/PondPreview.tsx",
  "src/components/portfolio/TryPacket.tsx",
  "src/components/portfolio/BetaChallengeNote.tsx",
  "src/components/portfolio/TryLink.tsx",
  "src/components/portfolio/RenfeMeasurement.tsx",
  "src/components/portfolio/PondOwnNote.tsx",
  "src/components/home/CommissionBrief.tsx",
];

function extractTrackEvents(files: string[]): Set<string> {
  const events = new Set<string>();
  for (const filePath of files) {
    try {
      const content = readFileSync(filePath, "utf8");
      const matches = content.match(/trackEvent\(['"]([^'"]+)['"]/g);
      if (matches) {
        for (const match of matches) {
          const eventName = match.match(/trackEvent\(['"]([^'"]+)['"]/)?.[1];
          if (eventName) {
            events.add(eventName);
          }
        }
      }
    } catch {
      // skip files that can't be read
    }
  }
  return events;
}

test("track-event catalogue is complete", () => {
  const firedEvents = extractTrackEvents(SOURCE_FILES);

  // Every fired event must be in the catalogue
  for (const event of firedEvents) {
    assert(
      TRACKED_EVENTS.has(event),
      `Uncatalogued trackEvent: "${event}"`,
    );
  }

  // Every catalogue entry must be fired at least once
  for (const event of TRACKED_EVENTS) {
    assert(
      firedEvents.has(event),
      `Missing trackEvent call: "${event}"`,
    );
  }
});

test("catalogue has expected events", () => {
  const expectedEvents = new Set([
    "bloxs_piece_source_download",
    "byo_note_captured",
    "byo_times_checked",
    "commission_brief_used",
    "gambit_rulesheet_download",
    "beta_challenge_copy",
    "pond_own_calendar_download",
    "pond_own_note_download",
    "pond_calendar_download",
    "qart_print_sheet_download",
    "renfe_route_brief_copy",
    "try_link_copy",
    "try_packet_download",
    "proof_sheet_print",
    "try_shortlist_link_copy",
    "ttt_handout_download",
    "bloxs_takeaway_copy",
  ]);

  const firedEvents = extractTrackEvents(SOURCE_FILES);

  assert.deepStrictEqual([...firedEvents].sort(), [...expectedEvents].sort());
});