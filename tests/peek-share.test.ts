import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  COPY_STATUS_RESET_MS,
  beginCopyAttempt,
  expireCopyStatus,
  initialCopyState,
  resolveCopyFailure,
  resolveCopySuccess,
  resolvePeekShareUrl,
} from "../src/lib/peek-link.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const shell = read("src/components/peek/PeekPage.tsx");
const styles = read("src/components/peek/peek.css");

test("peek share link renders a server fallback field and hydrates the copy button", () => {
  assert.match(
    shell,
    /import\s*\{\s*headers\s*\}\s*from\s*["']next\/headers["']/,
  );
  assert.match(shell, /resolvePeekShareUrl/);
  assert.match(
    shell,
    /resolvePeekShareUrl\(\s*project\.href\s*,\s*process\.env\.NEXT_PUBLIC_SITE_ORIGIN\s*,\s*host\s*,?\s*\)/,
  );
  assert.match(shell, /await headers\(\)/);
  assert.match(shell, /get\(\s*["']host["']\s*\)/);
  assert.doesNotMatch(shell, /x-forwarded-host/);

  const copy = read("src/components/peek/PeekCopyLink.tsx");
  const buttonIndex = copy.indexOf("Copy link");
  const fieldIndex = copy.indexOf('"peek-copy__field"');
  const mountedIndex = copy.indexOf("mounted ?");
  assert.ok(buttonIndex !== -1, "copy button present");
  assert.ok(fieldIndex !== -1, "copy field present");
  assert.ok(mountedIndex !== -1 && mountedIndex < buttonIndex, "button is gated behind mount");
  const gateEnd = copy.indexOf(") : null}", mountedIndex);
  assert.ok(gateEnd > mountedIndex, "mounted gate closes");
  assert.doesNotMatch(
    copy.slice(mountedIndex, gateEnd),
    /<input/,
    "the address field is not gated behind mount",
  );
  assert.match(copy, /value=\{shareUrl\}/);
  assert.doesNotMatch(copy, /manualLink/);

  const rowStart = copy.indexOf('className="peek-copy__row"');
  const rowEnd = copy.indexOf("</div>", rowStart);
  const row = copy.slice(rowStart, rowEnd);
  assert.match(row, /mounted \?/);
  assert.match(row, /Copy link/);
  assert.match(row, /role="status"/);
});

test("the share address stays hidden until a copy fails, then appears selected", () => {
  const copy = read("src/components/peek/PeekCopyLink.tsx");

  assert.match(
    copy,
    /copy\.status === "copied"[\s\S]*?copy\.status === "manual"[\s\S]*?Copy failed\. Select the link below\./,
  );
  assert.match(copy, /mounted && copy\.status !== "manual"/);
  assert.match(copy, /"peek-copy__field--hidden"/);
  assert.match(
    copy,
    /useLayoutEffect\(\(\) => \{[\s\S]*?copy\.status !== "manual"[\s\S]*?field\.focus\([\s\S]*?field\.select\(\)/,
  );
  assert.doesNotMatch(copy, /<input[^>]*\shidden[\s=>]/);

  const hiddenRule = styles.match(/\.peek-copy__field--hidden\s*\{([^}]*)\}/);
  assert.ok(hiddenRule, "peek.css hides the address without dropping its box");
  assert.match(hiddenRule[1], /visibility:\s*hidden/);
  assert.doesNotMatch(hiddenRule[1], /display:\s*none/);

  const rowRule = styles.match(/\.peek-copy__row\s*\{([^}]*)\}/);
  assert.ok(rowRule, "peek.css keeps the copy row");
  assert.match(rowRule[1], /min-height:\s*44px/);
});

test("resolvePeekShareUrl uses configured origin or local loopback host only", () => {
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned",
      "https://furma.tech",
      "localhost:3080",
    ),
    "https://furma.tech/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/tic-tac-toe-disappear",
      null,
      "localhost:3080",
    ),
    "http://localhost:3080/portfolio/tic-tac-toe-disappear",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned?ref=x#top",
      null,
      "127.0.0.1:4000",
    ),
    "http://127.0.0.1:4000/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned",
      "http://localhost:3080",
      "localhost:3080",
    ),
    "http://localhost:3080/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl("/portfolio/burned", null, "evil.example:3080"),
    "/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl("/portfolio/burned", null, "evil.example.com"),
    "/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned",
      "https://furma.tech/",
      "localhost:3080",
    ),
    "https://furma.tech/portfolio/burned",
  );
});

test("copy feedback resets after two seconds and handles retry and refusal", () => {
  assert.equal(COPY_STATUS_RESET_MS, 2000);

  const started = beginCopyAttempt(initialCopyState);
  assert.equal(started.attempt, 1);
  assert.equal(started.status, "idle");

  const copied = resolveCopySuccess(started, 1);
  assert.deepEqual(copied, { status: "copied", attempt: 1, manualUrl: "" });

  const expired = expireCopyStatus(copied, 1);
  assert.deepEqual(expired, { status: "idle", attempt: 1, manualUrl: "" });

  const retryStart = beginCopyAttempt(copied);
  assert.deepEqual(retryStart, { status: "idle", attempt: 2, manualUrl: "" });
  assert.deepEqual(expireCopyStatus(retryStart, 1), retryStart);
  assert.deepEqual(resolveCopySuccess(retryStart, 1), retryStart);
  assert.deepEqual(
    resolveCopyFailure(retryStart, 1, "http://localhost:3080/portfolio/burned"),
    retryStart,
  );

  const copiedAgain = resolveCopySuccess(retryStart, 2);
  assert.deepEqual(copiedAgain, { status: "copied", attempt: 2, manualUrl: "" });

  const staleExpiry = expireCopyStatus(copiedAgain, 1);
  assert.deepEqual(staleExpiry, copiedAgain);

  assert.deepEqual(expireCopyStatus(copiedAgain, 2), {
    status: "idle",
    attempt: 2,
    manualUrl: "",
  });

  const refusedRetryStart = beginCopyAttempt(copiedAgain);
  assert.deepEqual(refusedRetryStart, {
    status: "idle",
    attempt: 3,
    manualUrl: "",
  });
  assert.deepEqual(expireCopyStatus(refusedRetryStart, 2), refusedRetryStart);
  const refusedRetry = resolveCopyFailure(
    refusedRetryStart,
    3,
    "http://localhost:3080/portfolio/burned",
  );
  assert.deepEqual(refusedRetry, {
    status: "manual",
    attempt: 3,
    manualUrl: "http://localhost:3080/portfolio/burned",
  });
  assert.deepEqual(expireCopyStatus(refusedRetry, 2), refusedRetry);

  const refusedStart = beginCopyAttempt(initialCopyState);
  const refused = resolveCopyFailure(
    refusedStart,
    1,
    "http://localhost:3080/portfolio/burned",
  );
  assert.deepEqual(refused, {
    status: "manual",
    attempt: 1,
    manualUrl: "http://localhost:3080/portfolio/burned",
  });

  const lateSuccess = resolveCopySuccess(refused, 99);
  assert.deepEqual(lateSuccess, refused);

  const manualExpiry = expireCopyStatus(refused, 1);
  assert.deepEqual(manualExpiry, refused);

  assert.deepEqual(beginCopyAttempt(refused), {
    status: "idle",
    attempt: 2,
    manualUrl: "",
  });
});

test("peek door offers a quiet copy-link control after the state line", () => {
  assert.match(
    shell,
    /import\s*\{\s*PeekCopyLink\s*\}\s*from\s*["']@\/components\/peek\/PeekCopyLink["']/,
  );
  assert.doesNotMatch(shell, /["']use client["']/);

  const doorOpen = shell.indexOf('className="peek-door"');
  const doorClose = shell.indexOf("</div>", doorOpen);
  const stateAt = shell.indexOf('className="peek-state"');
  const copyAt = shell.indexOf("<PeekCopyLink");
  assert.ok(doorOpen !== -1 && doorClose > doorOpen);
  assert.ok(stateAt > doorOpen && copyAt > stateAt && copyAt < doorClose);
  assert.match(
    shell,
    /<PeekCopyLink\s+projectId=\{project\.id\}\s+shareUrl=\{shareUrl\}\s*\/>/,
  );

  const copy = read("src/components/peek/PeekCopyLink.tsx");
  assert.match(copy, /["']use client["']/);
  assert.match(copy, /export function PeekCopyLink/);
  assert.match(copy, /navigator\.clipboard/);
  assert.match(copy, /clipboard\.writeText\(shareUrl\)/);
  assert.match(
    copy,
    /trackEvent\(\s*["']peek_link_copy["']\s*,\s*\{\s*product:\s*projectId\s*\}\s*\)/,
  );
  assert.match(copy, /<button[\s\S]*type="button"[\s\S]*>\s*Copy link\s*<\/button>/);
  assert.match(copy, /<p[\s\S]*role="status"[\s\S]*aria-live="polite"[\s\S]*className="peek-copy__status"/);
  assert.match(copy, /<input[\s\S]*readOnly[\s\S]*aria-label="Product page link"/);
  assert.match(copy, /onFocus=\{\(event\) => event\.currentTarget\.select\(\)\}/);

  const analytics = read("src/lib/analytics-events.ts");
  assert.match(analytics, /peek_link_copy:\s*\[\s*["']product["']\s*\]/);

  const copyRule = styles.match(/\.peek-copy__button\s*\{([^}]*)\}/);
  assert.ok(copyRule, "peek.css has a .peek-copy__button rule");
  const minHeight = copyRule[1].match(/min-height:\s*(\d+)px/);
  assert.ok(minHeight, "peek-copy__button sets min-height");
  assert.ok(Number(minHeight[1]) >= 44, "peek-copy__button min-height >= 44px");
});

