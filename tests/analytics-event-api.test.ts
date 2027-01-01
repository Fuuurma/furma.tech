import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANALYTICS_EVENT_BODY_LIMIT,
  TRACKED_EVENTS,
  analyticsDataPoint,
  parseAnalyticsEventBody,
} from "../src/lib/analytics-events.ts";
import { POST } from "../src/app/api/events/route.ts";
import { ALL_PROJECTS, ARCHIVED_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { __resetRateLimiterForTests } from "../src/lib/rate-limit.ts";
import { registerTestHooks } from "./harness.ts";

registerTestHooks({ relative: "ts" });

const { checkBloxsOwnPiece } = await import("../src/lib/bloxs-own-piece.ts");
const { encodeBloxsVerdict } = await import("../src/lib/bloxs-verdict-travel.ts");

const CF_CONTEXT = Symbol.for("__cloudflare-context__");

function installWorkerEnv(env: Record<string, unknown>): void {
  (globalThis as unknown as Record<symbol, unknown>)[CF_CONTEXT] = {
    env,
    cf: undefined,
    ctx: {},
  };
}

function removeWorkerEnv(): void {
  delete (globalThis as unknown as Record<symbol, unknown>)[CF_CONTEXT];
}

test.afterEach(() => {
  removeWorkerEnv();
  __resetRateLimiterForTests();
});

function eventRequest(
  body: string,
  headers: Record<string, string> = {},
): Request {
  return new Request("https://furma.tech/api/events", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://furma.tech",
      ...headers,
    },
    body,
  });
}

function streamedEventRequest(chunks: Uint8Array[]): Request {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return new Request("https://furma.tech/api/events", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://furma.tech" },
    body,
    duplex: "half",
  });
}

function recordingLimiter(keys: string[], success = true) {
  return {
    async limit({ key }: { key: string }) {
      keys.push(key);
      return { success };
    },
  };
}

function recordingDataset(points: unknown[]) {
  return {
    writeDataPoint(point: unknown) {
      points.push(point);
    },
  };
}

function workerEnv(limiterKeys: string[], points: unknown[], success = true) {
  return {
    PUBLIC_EVENT_RATE_LIMITER: recordingLimiter(limiterKeys, success),
    FURMA_EVENTS: recordingDataset(points),
  };
}

test("parseAnalyticsEventBody normalizes a minimal event", () => {
  assert.deepEqual(parseAnalyticsEventBody('{"name":"home_entry_action"}'), {
    ok: true,
    event: { name: "home_entry_action" },
  });
});

test("parseAnalyticsEventBody keeps a validated data subset", () => {
  assert.deepEqual(
    parseAnalyticsEventBody(
      '{"name":"contact_form_submit","data":{"interest":"putarenfe","hasTried":true,"hasBrief":false,"hasVerdict":true}}',
    ),
    {
      ok: true,
      event: {
        name: "contact_form_submit",
        data: { interest: "putarenfe", hasTried: true, hasBrief: false, hasVerdict: true },
      },
    },
  );
});

test("parseAnalyticsEventBody refuses malformed and out-of-contract bodies", () => {
  const refused = [
    "",
    "   ",
    "not json",
    "null",
    "true",
    "42",
    '"home_entry_action"',
    "[]",
    "[1,2]",
    "{}",
    '{"name":42}',
    '{"name":null}',
    '{"name":"page_view"}',
    '{"name":"constructor"}',
    '{"data":{"action":"projects"}}',
    '{"name":"home_entry_action","extra":1}',
    '{"name":"home_entry_action","data":null}',
    '{"name":"home_entry_action","data":[]}',
    '{"name":"home_entry_action","data":"x"}',
    '{"name":"home_entry_action","data":5}',
    '{"name":"home_entry_action","data":{"bogus":"x"}}',
    '{"name":"home_entry_action","data":{"action":{"nested":1}}}',
    '{"name":"home_entry_action","data":{"action":["projects"]}}',
    '{"name":"home_entry_action","data":{"action":1e999}}',
    '{"name":"home_entry_action","data":{"action":-1e999}}',
    `{"name":"home_entry_action","data":{"action":"${"a".repeat(97)}"}}`,
    '{"name":"home_entry_action","data":{"action":"a\\nb"}}',
    '{"name":"home_entry_action","data":{"action":"a\\u0000b"}}',
    '{"name":"home_entry_action","data":{"action":"a\\u007fb"}}',
  ];
  for (const body of refused) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

const CALL_SITE_PAYLOADS = [
  {
    callSite: "src/components/home/PlasticHome.tsx:807",
    name: "contact_form_submit",
    data: { interest: "qart", hasTried: true, hasBrief: false, hasShortlist: true, hasVerdict: true },
  },
  {
    callSite: "src/components/home/PlasticHome.tsx:1391",
    name: "contact_letter_seeded",
    data: { interest: "all", hasTried: false, hasBrief: true, hasShortlist: false, hasVerdict: true },
  },
  {
    callSite: "src/components/home/PlasticHome.tsx:1577",
    name: "home_entry_action",
    data: { action: "projects" },
  },
  {
    callSite: "src/components/home/PlasticHome.tsx:1581",
    name: "home_entry_action",
    data: { action: "contact" },
  },
  {
    callSite: "src/components/home/PlasticHome.tsx:1623",
    name: "home_product_open",
    data: { product: "tic-tac-toe" },
  },
  {
    callSite: "src/components/portfolio/GambitOwnPosition.tsx:327",
    name: "gambit_own_position_move",
    data: { card: "knight-move" },
  },
  {
    callSite: "src/components/portfolio/VanishingGame.tsx:104",
    name: "vanishing_game_finish",
    data: { product: "tic-tac-toe", outcome: "x-win" },
  },
  {
    callSite: "src/components/portfolio/QArtOwnText.tsx:86",
    name: "byo_qart_text_checked",
    data: { product: "qart", version: 1 },
  },
  {
    callSite: "src/components/portfolio/QArtOwnText.tsx:132",
    name: "qart_code_download",
    data: { product: "qart", version: 1, treatment: "plain" },
  },
  {
    callSite: "src/components/portfolio/QArtOwnText.tsx:155",
    name: "try_verdict_letter_open",
    data: { product: "qart", kind: "comfortable" },
  },
  {
    callSite: "src/components/portfolio/TryLink.tsx:110",
    name: "try_link_copy",
    data: { product: "qart" },
  },
  {
    callSite: "src/components/portfolio/RenfeTimesPattern.tsx:235",
    name: "byo_times_checked",
    data: { product: "putarenfe", kind: "pattern", verdict: "all-within" },
  },
  {
    callSite: "src/components/portfolio/RenfeOwnTimes.tsx:269",
    name: "byo_times_checked",
    data: { product: "putarenfe", kind: "on-time" },
  },
  {
    callSite: "src/components/portfolio/RenfeOwnTimes.tsx:282",
    name: "try_verdict_letter_open",
    data: { product: "putarenfe", kind: "late" },
  },
  {
    callSite: "src/components/portfolio/PondNoteImport.tsx:108",
    name: "byo_note_captured",
    data: { product: "pond", kind: "import" },
  },
  {
    callSite: "src/components/portfolio/PondNoteImport.tsx:150",
    name: "pond_import_note_download",
    data: { product: "pond" },
  },
  {
    callSite: "src/components/portfolio/PondNoteImport.tsx:172",
    name: "pond_import_calendar_download",
    data: { product: "pond" },
  },
  {
    callSite: "src/components/portfolio/PondOwnNote.tsx:163",
    name: "byo_note_captured",
    data: { product: "pond" },
  },
  {
    callSite: "src/components/portfolio/PondOwnNote.tsx:191",
    name: "pond_own_note_download",
    data: { product: "pond" },
  },
  {
    callSite: "src/components/portfolio/PondOwnNote.tsx:206",
    name: "pond_own_calendar_download",
    data: { product: "pond" },
  },
  {
    callSite: "src/components/portfolio/PondPreview.tsx:503",
    name: "pond_calendar_download",
    data: { product: "pond", notes: 2 },
  },
  {
    callSite: "src/components/portfolio/RenfeMeasurement.tsx:215",
    name: "renfe_route_brief_copy",
    data: { product: "putarenfe" },
  },
  {
    callSite: "src/components/portfolio/GambitChallengeNote.tsx:60",
    name: "beta_challenge_copy",
    data: { product: "gambit-deck" },
  },
  {
    callSite: "src/components/portfolio/BetaChallengeNote.tsx:28",
    name: "beta_challenge_copy",
    data: { product: "tic-tac-toe" },
  },
  {
    callSite: "src/components/portfolio/GambitRuleSheet.tsx:36",
    name: "gambit_rulesheet_download",
    data: { product: "gambit-deck" },
  },
  {
    callSite: "src/components/portfolio/QArtPrintSheet.tsx:185",
    name: "qart_print_sheet_download",
    data: { printWidthMm: 30, verdict: "comfortable" },
  },
  {
    callSite: "src/components/portfolio/BloxsProvenance.tsx:72",
    name: "bloxs_takeaway_copy",
    data: { product: "bloxs" },
  },
  {
    callSite: "src/components/portfolio/BloxsPieceSource.tsx:38",
    name: "bloxs_piece_source_download",
    data: { product: "bloxs", piece: "Dialog" },
  },
  {
    callSite: "src/components/portfolio/BloxsOwnPiece.tsx:225",
    name: "byo_piece_checked",
    data: { product: "bloxs", verdict: "ready" },
  },
  {
    callSite: "src/components/portfolio/BloxsOwnPiece.tsx:270",
    name: "try_verdict_letter_open",
    data: { product: "bloxs", kind: "ready" },
  },
  {
    callSite: "src/components/portfolio/TttHandout.tsx:19",
    name: "ttt_handout_download",
    data: { product: "tic-tac-toe" },
  },
  {
    callSite: "src/components/peek/PeekCopyLink.tsx:39",
    name: "peek_link_copy",
    data: { product: "tic-tac-toe" },
  },
  {
    callSite: "src/components/peek/PeekOpenTracker.tsx:16",
    name: "peek_open",
    data: { product: "tic-tac-toe" },
  },
] as const;

test("every tracked event's real call-site payload parses ok", () => {
  const covered = new Set(CALL_SITE_PAYLOADS.map((entry) => entry.name));
  assert.deepEqual([...covered].sort(), Object.keys(TRACKED_EVENTS).sort());
  for (const entry of CALL_SITE_PAYLOADS) {
    assert.deepEqual(
      parseAnalyticsEventBody(
        JSON.stringify({ name: entry.name, data: entry.data }),
      ),
      { ok: true, event: { name: entry.name, data: entry.data } },
      entry.callSite,
    );
  }
});

test("parseAnalyticsEventBody accepts every catalogue product and rejects non-catalogue ids", () => {
  for (const project of ALL_PROJECTS) {
    const parsed = parseAnalyticsEventBody(
      JSON.stringify({ name: "try_link_copy", data: { product: project.id } }),
    );
    assert.equal(parsed.ok, true, project.id);
  }
  for (const body of [
    '{"name":"try_link_copy","data":{"product":"invented-product"}}',
    '{"name":"try_link_copy","data":{"product":"restauManager"}}',
    '{"name":"try_link_copy","data":{"product":42}}',
  ]) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

test("peek and home open events require an advertised product", () => {
  const names = ["peek_open", "peek_link_copy", "home_product_open"];
  for (const name of names) {
    for (const project of HOME_PROJECTS) {
      assert.deepEqual(
        parseAnalyticsEventBody(JSON.stringify({ name, data: { product: project.id } })),
        { ok: true, event: { name, data: { product: project.id } } },
        `${name} accepts ${project.id}`,
      );
    }
    for (const project of ARCHIVED_PROJECTS) {
      assert.deepEqual(
        parseAnalyticsEventBody(JSON.stringify({ name, data: { product: project.id } })),
        { ok: false },
        `${name} refuses archived ${project.id}`,
      );
    }
    const refused = [
      JSON.stringify({ name }),
      JSON.stringify({ name, data: {} }),
      JSON.stringify({ name, data: { product: "invented-product" } }),
      JSON.stringify({ name, data: { product: 42 } }),
      JSON.stringify({ name, data: { product: null } }),
      JSON.stringify({ name, data: { product: true } }),
      JSON.stringify({ name, data: { product: "restauManager" } }),
      JSON.stringify({ name, data: { product: "tic-tac-toe", extra: 1 } }),
    ];
    for (const body of refused) {
      assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, `${name} refuses ${body}`);
    }
  }
});

test("parseAnalyticsEventBody accepts every advertised interest, all and boolean flags", () => {
  for (const interest of [...HOME_PROJECTS.map((project) => project.id), "all"]) {
    for (const flag of [true, false]) {
      const parsed = parseAnalyticsEventBody(
        JSON.stringify({
          name: "contact_letter_seeded",
          data: {
            interest,
            hasTried: flag,
            hasBrief: !flag,
            hasShortlist: flag,
            hasVerdict: flag,
          },
        }),
      );
      assert.equal(parsed.ok, true, `${interest} ${flag}`);
    }
  }
  for (const body of [
    '{"name":"contact_form_submit","data":{"interest":"pond"}}',
    '{"name":"contact_form_submit","data":{"interest":"invented"}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasTried":"true"}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasBrief":"false"}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasShortlist":"true"}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasShortlist":null}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasTried":1}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasVerdict":"true"}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasVerdict":1}}',
    '{"name":"contact_letter_seeded","data":{"interest":"all","hasVerdict":null}}',
    '{"name":"contact_form_submit","data":{"interest":"all","hasVerdict":"false"}}',
  ]) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

test("parseAnalyticsEventBody accepts the exact string values emitted at call sites", () => {
  const cases: Array<[string, Record<string, string | number | boolean>]> = [
    ["home_entry_action", { action: "projects" }],
    ["home_entry_action", { action: "contact" }],
    ["byo_note_captured", { product: "pond", kind: "import" }],
    ["byo_times_checked", { product: "putarenfe", kind: "pattern", verdict: "all-within" }],
    ["byo_times_checked", { product: "putarenfe", kind: "pattern", verdict: "some-over" }],
    ["byo_times_checked", { product: "putarenfe", kind: "pattern", verdict: "all-over" }],
    ["byo_times_checked", { product: "putarenfe", kind: "pattern", verdict: "unknown" }],
    ["byo_times_checked", { product: "putarenfe", kind: "on-time" }],
    ["byo_times_checked", { product: "putarenfe", kind: "early" }],
    ["byo_times_checked", { product: "putarenfe", kind: "late" }],
    ["byo_times_checked", { product: "putarenfe", kind: "unknown" }],
    ["byo_piece_checked", { product: "bloxs", verdict: "ready" }],
    ["byo_piece_checked", { product: "bloxs", verdict: "gaps" }],
    ["qart_code_download", { product: "qart", version: 7, treatment: "plain" }],
    ["qart_print_sheet_download", { printWidthMm: 20, verdict: "too-small" }],
    ["qart_print_sheet_download", { printWidthMm: 30, verdict: "comfortable" }],
    ["qart_print_sheet_download", { printWidthMm: 40, verdict: "tight" }],
    ["qart_print_sheet_download", { printWidthMm: 50, verdict: "comfortable" }],
    ["bloxs_piece_source_download", { product: "bloxs", piece: "Dialog" }],
    ["bloxs_piece_source_download", { product: "bloxs", piece: "Command menu" }],
    ["bloxs_piece_source_download", { product: "bloxs", piece: "Toast" }],
    ["gambit_own_position_move", { card: "knight-move" }],
    ["gambit_own_position_move", { card: "rook-move" }],
    ["gambit_own_position_move", { card: "bishop-move" }],
    ["vanishing_game_finish", { product: "tic-tac-toe", outcome: "x-win" }],
    ["vanishing_game_finish", { product: "tic-tac-toe", outcome: "o-win" }],
    ["vanishing_game_finish", { product: "tic-tac-toe", outcome: "draw" }],
  ];
  for (const [name, data] of cases) {
    assert.equal(
      parseAnalyticsEventBody(JSON.stringify({ name, data })).ok,
      true,
      `${name} ${JSON.stringify(data)}`,
    );
  }
  for (const body of [
    '{"name":"qart_print_sheet_download","data":{"printWidthMm":30,"verdict":"fits"}}',
    '{"name":"byo_times_checked","data":{"product":"putarenfe","kind":"invented"}}',
    '{"name":"home_entry_action","data":{"action":"settings"}}',
    '{"name":"bloxs_piece_source_download","data":{"product":"bloxs","piece":"Inbox"}}',
    '{"name":"gambit_own_position_move","data":{"card":"queen-move"}}',
    '{"name":"vanishing_game_finish","data":{"product":"tic-tac-toe","outcome":"tie"}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":1,"treatment":"art"}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":1,"treatment":"Plain"}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":1,"treatment":""}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":1,"treatment":null}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":"0","treatment":"plain"}}',
  ]) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

test("try_verdict_letter_open accepts every verdict-door kind and rejects free text and payloads", () => {
  const doors: Array<[string, string]> = [
    ["putarenfe", "on-time"],
    ["putarenfe", "early"],
    ["putarenfe", "late"],
    ["putarenfe", "unknown"],
    ["qart", "comfortable"],
    ["qart", "tight"],
    ["qart", "too-small"],
    ["bloxs", "ready"],
    ["bloxs", "gaps"],
  ];
  for (const [product, kind] of doors) {
    const body = JSON.stringify({
      name: "try_verdict_letter_open",
      data: { product, kind },
    });
    assert.deepEqual(parseAnalyticsEventBody(body), {
      ok: true,
      event: { name: "try_verdict_letter_open", data: { product, kind } },
    });
  }
  const bloxsInput = {
    piece: "Popover",
    source: "Radix Primitives",
    licence: "MIT",
    mechanics: "Anchoring a panel to its trigger.",
    notTaken: "The positioning engine.",
  };
  const bloxsPayload = encodeBloxsVerdict(
    bloxsInput,
    checkBloxsOwnPiece(bloxsInput),
  );
  assert.ok(bloxsPayload);
  for (const body of [
    '{"name":"try_verdict_letter_open","data":{"product":"qart","kind":"delayed"}}',
    '{"name":"try_verdict_letter_open","data":{"product":"qart","kind":"too small"}}',
    '{"name":"try_verdict_letter_open","data":{"product":"qart","kind":"Too-Small"}}',
    '{"name":"try_verdict_letter_open","data":{"product":"qart","kind":"furma.tech"}}',
    '{"name":"try_verdict_letter_open","data":{"product":"qart","kind":""}}',
    '{"name":"try_verdict_letter_open","data":{"product":"qart","kind":42}}',
    '{"name":"try_verdict_letter_open","data":{"product":"invented","kind":"comfortable"}}',
    '{"name":"try_verdict_letter_open","data":{"product":"gart","kind":"tight"}}',
    JSON.stringify({
      name: "try_verdict_letter_open",
      data: { product: "bloxs", kind: bloxsPayload },
    }),
    JSON.stringify({
      name: "try_verdict_letter_open",
      data: { product: "bloxs", kind: `bloxs:${bloxsPayload}` },
    }),
  ]) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

test("parseAnalyticsEventBody accepts only in-range integer versions, print widths and note counts", () => {
  for (let version = 1; version <= 10; version += 1) {
    assert.equal(
      parseAnalyticsEventBody(
        JSON.stringify({
          name: "byo_qart_text_checked",
          data: { product: "qart", version },
        }),
      ).ok,
      true,
      `version ${version}`,
    );
  }
  for (let version = 1; version <= 10; version += 1) {
    assert.equal(
      parseAnalyticsEventBody(
        JSON.stringify({
          name: "qart_code_download",
          data: { product: "qart", version, treatment: "plain" },
        }),
      ).ok,
      true,
      `qart_code_download version ${version}`,
    );
  }
  for (const printWidthMm of [20, 30, 40, 50]) {
    assert.equal(
      parseAnalyticsEventBody(
        JSON.stringify({
          name: "qart_print_sheet_download",
          data: { printWidthMm, verdict: "comfortable" },
        }),
      ).ok,
      true,
      `printWidthMm ${printWidthMm}`,
    );
  }
  for (const notes of [1, 2, 1000]) {
    assert.equal(
      parseAnalyticsEventBody(
        JSON.stringify({
          name: "pond_calendar_download",
          data: { product: "pond", notes },
        }),
      ).ok,
      true,
      `notes ${notes}`,
    );
  }
  for (const body of [
    '{"name":"byo_qart_text_checked","data":{"product":"qart","version":0}}',
    '{"name":"byo_qart_text_checked","data":{"product":"qart","version":11}}',
    '{"name":"byo_qart_text_checked","data":{"product":"qart","version":1.5}}',
    '{"name":"byo_qart_text_checked","data":{"product":"qart","version":"4"}}',
    '{"name":"byo_qart_text_checked","data":{"product":"qart","version":1e9}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":0,"treatment":"plain"}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":11,"treatment":"plain"}}',
    '{"name":"qart_code_download","data":{"product":"qart","version":7.5,"treatment":"plain"}}',
    '{"name":"qart_print_sheet_download","data":{"printWidthMm":25,"verdict":"comfortable"}}',
    '{"name":"qart_print_sheet_download","data":{"printWidthMm":1e9,"verdict":"comfortable"}}',
    '{"name":"qart_print_sheet_download","data":{"printWidthMm":"30","verdict":"comfortable"}}',
    '{"name":"pond_calendar_download","data":{"product":"pond","notes":0}}',
    '{"name":"pond_calendar_download","data":{"product":"pond","notes":-1}}',
    '{"name":"pond_calendar_download","data":{"product":"pond","notes":1001}}',
    '{"name":"pond_calendar_download","data":{"product":"pond","notes":2.5}}',
    '{"name":"pond_calendar_download","data":{"product":"pond","notes":1e9}}',
    '{"name":"pond_calendar_download","data":{"product":"pond","notes":"2"}}',
  ]) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

test("analyticsDataPoint writes the fixed blob, double and index schema", () => {
  const point = analyticsDataPoint({
    name: "synthetic_full",
    data: {
      product: "pond",
      kind: "import",
      verdict: "fits",
      action: "copy",
      piece: "piece-1",
      card: "card-9",
      outcome: "won",
      interest: "qart",
      hasTried: true,
      hasBrief: false,
      hasShortlist: null,
      hasVerdict: true,
      version: 4,
      printWidthMm: 62.5,
      notes: 7,
      treatment: "plain",
    },
  });
  assert.deepEqual(point.blobs, [
    "synthetic_full",
    "pond",
    "import",
    "fits",
    "copy",
    "piece-1",
    "card-9",
    "won",
    "qart",
    "true",
    "false",
    null,
    "plain",
    "true",
  ]);
  assert.deepEqual(point.doubles, [1, 4, 62.5, 7]);
  assert.deepEqual(point.indexes, ["synthetic_full"]);
});

test("analyticsDataPoint nulls absent fields and marks absent numbers -1", () => {
  const point = analyticsDataPoint({ name: "home_entry_action" });
  assert.deepEqual(point.blobs, [
    "home_entry_action",
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  assert.deepEqual(point.doubles, [1, -1, -1, -1]);
  assert.deepEqual(point.indexes, ["home_entry_action"]);
});

test("POST /api/events writes one data point for a valid event inside the Worker", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const response = await POST(
    eventRequest('{"name":"home_entry_action","data":{"action":"projects"}}', {
      "cf-connecting-ip": "203.0.113.7",
    }),
  );
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
  assert.deepEqual(keys, ["events:caller:203.0.113.7"]);
  assert.equal(points.length, 1);
  assert.deepEqual(points[0], {
    blobs: [
      "home_entry_action",
      null,
      null,
      null,
      "projects",
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ],
    doubles: [1, -1, -1, -1],
    indexes: ["home_entry_action"],
  });
});

test("POST /api/events returns 502 when the dataset write throws", async () => {
  const keys: string[] = [];
  installWorkerEnv({
    PUBLIC_EVENT_RATE_LIMITER: recordingLimiter(keys),
    FURMA_EVENTS: {
      writeDataPoint() {
        throw new Error("dataset unavailable");
      },
    },
  });
  const response = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(response.status, 502);
  assert.equal(await response.text(), "");
});

test("POST /api/events drops a valid event silently outside the Worker", async () => {
  removeWorkerEnv();
  const response = await POST(
    eventRequest('{"name":"home_entry_action","data":{"action":"contact"}}'),
  );
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
});

test("POST /api/events throttles rotating outside-Worker callers through one shared bucket", async () => {
  removeWorkerEnv();
  const body = '{"name":"home_entry_action"}';
  for (let i = 0; i < 30; i += 1) {
    const response = await POST(
      eventRequest(body, { "cf-connecting-ip": `192.0.2.${60 + i}` }),
    );
    assert.equal(response.status, 204, `event ${i + 1}`);
  }
  const refused = await POST(
    eventRequest(body, { "cf-connecting-ip": "192.0.2.200" }),
  );
  assert.equal(refused.status, 429);
  assert.equal(await refused.text(), "");
  const anonymous = await POST(eventRequest(body));
  assert.equal(anonymous.status, 429);
  assert.equal(await anonymous.text(), "");
});

test("POST /api/events sends Retry-After in whole seconds until the shared bucket frees", async (t) => {
  removeWorkerEnv();
  const start = Date.UTC(2026, 11, 30);
  let now = start;
  t.mock.method(Date, "now", () => now);
  const body = '{"name":"home_entry_action"}';
  for (let i = 0; i < 30; i += 1) {
    const response = await POST(eventRequest(body));
    assert.equal(response.status, 204, `event ${i + 1}`);
  }
  const clockReadings: Array<[offsetMs: number, retryAfter: string, when: string]> =
    [
      [0, "60", "the window has just filled"],
      [39_500, "21", "part of the window has elapsed and the remainder rounds up"],
      [59_999, "1", "the window is about to free"],
      [-10_000, "60", "the clock stepped back below the first hit"],
    ];
  for (const [offsetMs, retryAfter, when] of clockReadings) {
    now = start + offsetMs;
    const response = await POST(eventRequest(body));
    assert.equal(response.status, 429, when);
    assert.equal(await response.text(), "", when);
    assert.equal(response.headers.get("retry-after"), retryAfter, when);
  }
});

test("POST /api/events returns 429 and writes nothing for a denied caller", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points, false));
  const response = await POST(
    eventRequest("not json at all", { "cf-connecting-ip": "198.51.100.9" }),
  );
  assert.equal(response.status, 429);
  assert.equal(await response.text(), "");
  assert.equal(response.headers.get("retry-after"), null);
  assert.deepEqual(keys, ["events:caller:198.51.100.9"]);
  assert.deepEqual(points, []);
});

test("POST /api/events fails closed when the limiter binding is missing inside the Worker", async () => {
  const points: unknown[] = [];
  installWorkerEnv({ FURMA_EVENTS: recordingDataset(points) });
  const response = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(response.status, 429);
  assert.deepEqual(points, []);
});

test("POST /api/events returns 502 without a write when the dataset binding is missing inside the Worker", async () => {
  const keys: string[] = [];
  installWorkerEnv({ PUBLIC_EVENT_RATE_LIMITER: recordingLimiter(keys) });
  const response = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(response.status, 502);
  assert.equal(await response.text(), "");
  assert.deepEqual(keys, ["events:caller:anonymous"]);
});

test("POST /api/events returns 502 without a write when the dataset binding is unusable inside the Worker", async () => {
  const keys: string[] = [];
  installWorkerEnv({
    PUBLIC_EVENT_RATE_LIMITER: recordingLimiter(keys),
    FURMA_EVENTS: { writeDataPoint: 42 },
  });
  const response = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(response.status, 502);
  assert.equal(await response.text(), "");
  assert.deepEqual(keys, ["events:caller:anonymous"]);
});

test("POST /api/events refuses invalid bodies without writing", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  for (const body of [
    "not json",
    '{"name":"page_view"}',
    '{"name":"home_entry_action","data":{"bogus":1}}',
    '{"name":"home_entry_action","extra":1}',
  ]) {
    const response = await POST(eventRequest(body));
    assert.equal(response.status, 400, body);
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(points, []);
});

test("POST /api/events returns 400 and writes nothing for out-of-set values", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  for (const body of [
    '{"name":"try_link_copy","data":{"product":"invented-product"}}',
    '{"name":"qart_print_sheet_download","data":{"printWidthMm":30,"verdict":"fits"}}',
    '{"name":"contact_form_submit","data":{"interest":"all","hasTried":"true"}}',
    '{"name":"qart_print_sheet_download","data":{"printWidthMm":1e9,"verdict":"comfortable"}}',
  ]) {
    const response = await POST(eventRequest(body));
    assert.equal(response.status, 400, body);
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(points, []);
});

test("POST /api/events enforces the 2048 byte body cap", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));

  const exact = `{"name":"home_entry_action","data":{"action":"projects"}}`;
  const padded = exact + " ".repeat(ANALYTICS_EVENT_BODY_LIMIT - exact.length);
  assert.equal(new TextEncoder().encode(padded).byteLength, ANALYTICS_EVENT_BODY_LIMIT);
  const accepted = await POST(eventRequest(padded));
  assert.equal(accepted.status, 204);
  assert.equal(points.length, 1);

  const oversized = padded + " ";
  const refused = await POST(eventRequest(oversized));
  assert.equal(refused.status, 413);
  assert.equal(await refused.text(), "");
  assert.equal(points.length, 1);
});

test("POST /api/events cancels an undeclared stream once the body cap is crossed", async () => {
  removeWorkerEnv();
  let cancelled = false;
  let pulled = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulled += 1;
      if (pulled <= 64) {
        controller.enqueue(new Uint8Array(1024));
      } else {
        controller.close();
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  const response = await POST(
    new Request("https://furma.tech/api/events", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://furma.tech" },
      body,
      duplex: "half",
    }),
  );
  assert.equal(response.status, 413);
  assert.equal(await response.text(), "");
  assert.equal(cancelled, true);
  assert.ok(pulled <= 32, `stream pulled ${pulled} times`);
});

test("POST /api/events does not spend the shared fallback bucket on refused bodies", async () => {
  removeWorkerEnv();
  for (let i = 0; i < 15; i += 1) {
    const malformed = await POST(eventRequest("not json"));
    assert.equal(malformed.status, 400, `malformed ${i + 1}`);
    const oversized = await POST(
      streamedEventRequest([
        new Uint8Array(ANALYTICS_EVENT_BODY_LIMIT),
        new Uint8Array(1),
      ]),
    );
    assert.equal(oversized.status, 413, `oversized ${i + 1}`);
    assert.equal(await oversized.text(), "");
  }
  const honest = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(honest.status, 204);
  assert.equal(await honest.text(), "");
});

test("POST /api/events never echoes payload content in refusals", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const secret = "visitor-typed-secret-text";
  const response = await POST(
    eventRequest(
      `{"name":"home_entry_action","data":{"action":"${secret}","bogus":"${secret}"}}`,
    ),
  );
  assert.equal(response.status, 400);
  const body = await response.text();
  assert.equal(body.includes(secret), false);
  assert.equal(points.length, 0);
});

test("POST /api/events rejects cross-origin, malformed Origin and cross-site requests with 403 before rate limiting", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const cases: Array<Record<string, string>> = [
    { origin: "https://evil.example" },
    { origin: "http://furma.tech" },
    { origin: "null" },
    { origin: "not-a-url" },
    { origin: "" },
    { "sec-fetch-site": "cross-site" },
    { origin: "https://furma.tech", "sec-fetch-site": "cross-site" },
  ];
  for (const headers of cases) {
    const response = await POST(
      eventRequest('{"name":"home_entry_action"}', headers),
    );
    assert.equal(response.status, 403, JSON.stringify(headers));
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(keys, []);
  assert.deepEqual(points, []);
});

test("POST /api/events refuses absent-Origin requests with 403 before rate limiting", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  for (const headers of [
    {},
    { "sec-fetch-site": "same-origin" },
    { "sec-fetch-site": "none" },
  ]) {
    const response = await POST(
      new Request("https://furma.tech/api/events", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: '{"name":"home_entry_action"}',
      }),
    );
    assert.equal(response.status, 403, JSON.stringify(headers));
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(keys, []);
  assert.deepEqual(points, []);
});

test("POST /api/events rejects non-JSON Content-Type with 415 before rate limiting", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const cases: Array<Record<string, string>> = [
    {},
    { "content-type": "text/plain" },
    { "content-type": "text/plain; charset=utf-8" },
    { "content-type": "application/x-www-form-urlencoded" },
    { "content-type": "multipart/form-data; boundary=abc" },
    { "content-type": "application/json-patch+json" },
  ];
  for (const headers of cases) {
    const request = new Request("https://furma.tech/api/events", {
      method: "POST",
      headers: { origin: "https://furma.tech", ...headers },
      body: '{"name":"home_entry_action"}',
    });
    const response = await POST(request);
    assert.equal(response.status, 415, JSON.stringify(headers));
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(keys, []);
  assert.deepEqual(points, []);
});

test("POST /api/events accepts same-origin JSON, charset parameters and JSON Blob bodies", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));

  const sameOrigin = await POST(
    eventRequest('{"name":"home_entry_action"}', {
      origin: "https://furma.tech",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json; charset=utf-8",
    }),
  );
  assert.equal(sameOrigin.status, 204);
  assert.equal(await sameOrigin.text(), "");

  const beaconRequest = new Request("https://furma.tech/api/events", {
    method: "POST",
    headers: { origin: "https://furma.tech" },
    body: new Blob(['{"name":"home_entry_action"}'], { type: "application/json" }),
  });
  const beacon = await POST(beaconRequest);
  assert.equal(beacon.status, 204);
  assert.equal(await beacon.text(), "");

  assert.equal(points.length, 2);
});
