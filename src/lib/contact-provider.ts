/**
 * Contact durable-provider boundary.
 *
 * The site must NEVER fabricate success. A submission is treated as successful
 * only when a configured durable provider (e.g. a webhook, CRM, or inbox
 * endpoint) accepts AND acknowledges persistence per the contract below. With
 * no provider configured the boundary fails closed: callers surface a truthful
 * retry / direct-contact alternative and never display a generated receipt id
 * or enrollment confirmation.
 *
 * Configuration is read at call time so operators can enable a provider via env
 * without code changes, and so tests can inject a fake environment:
 *   CONTACT_PROVIDER_URL    HTTPS endpoint that durably records the submission.
 *   CONTACT_PROVIDER_TOKEN  Optional bearer token sent to the endpoint.
 * No provider is invented here. When the URL is absent or invalid the boundary
 * reports "not-configured" and the caller must treat that as a non-success.
 * A timeout or unreachable outcome is retried once with the same idempotency
 * key; every answered outcome is final. Each attempt gets its own timeout
 * budget — CONTACT_PROVIDER_TIMEOUT_MS by default — so one submission waits
 * through at most two full timeout budgets.
 *
 * ## Persistence-acknowledgment contract
 * The provider MUST durably record the submission AND respond with a 2xx
 * body that matches the acknowledgment schema. The boundary treats any 2xx
 * response without that contract acknowledgment as "not recorded" and returns
 * `{ ok: false, message: "provider-acknowledgment-missing" }`. This prevents
 * a misconfigured webhook (e.g. one that only echoes a 200 OK) from making
 * the UI report success while the contact is lost.
 *
 * Acknowledged response shape (any one of these is sufficient, plus an
 * optional reference / id / real-boolean "duplicate" flag):
 *   { "acknowledged": true }                                // canonical
 *   { "acknowledged": true, "reference": "<provider-id>" }  // canonical + id
 *   { "ok": true, "reference": "<provider-id>" }            // legacy alias
 *   { "ok": true, "id": "<provider-id>" }                   // legacy alias
 *   { "acknowledged": true, "duplicate": true }             // collapsed repeat
 * Anything else — including an empty body, `{ ok: true }` with no id, a
 * plain `{ "status": "received" }`, or HTML — is rejected.
 */

import { contactIdempotencyKey } from "./contact-idempotency.ts";

export type SubmissionChannel = "contact";

export interface ContactSubmission {
  channel: SubmissionChannel;
  name: string;
  email: string;
  subject?: string;
  message: string;
  /** Product-interest slug forwarded to the provider. */
  interest?: string;
}

export interface ProviderResolution {
  configured: boolean;
  url?: string;
  token?: string;
}

export interface SubmissionResult {
  ok: boolean;
  /** Provider-returned reference when available. NEVER fabricated by us. */
  reference?: string;
  /** True only when the provider reports it collapsed a repeated send. */
  duplicate?: boolean;
  /** Safe-to-surface reason describing why the submission did not succeed. */
  message?: string;
}

/**
 * Resolve the durable provider from an environment. Pure + deterministic so it
 * can be unit-tested with an injected env. Only `https:` resolves as configured;
 * `http:` and non-HTTP schemes (`file:`, `javascript:`) fail closed.
 */
export function resolveContactProvider(
  env: NodeJS.ProcessEnv = process.env,
): ProviderResolution {
  const raw = (env.CONTACT_PROVIDER_URL ?? "").trim();
  if (!raw) return { configured: false };

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { configured: false };
  }

  if (parsed.protocol !== "https:") {
    return { configured: false };
  }

  const token = (env.CONTACT_PROVIDER_TOKEN ?? "").trim() || undefined;
  return { configured: true, url: raw, token };
}

export const CONTACT_PROVIDER_TIMEOUT_MS = 8_000;

const MAX_PROVIDER_RESPONSE_BYTES = 16_384;

/**
 * Submit a validated payload to the resolved provider. Returns a truthful result
 * in every case: never throws, never fabricates a reference, and never reports
 * success when the provider is unconfigured or unreachable.
 */
export async function submitToProvider(
  submission: ContactSubmission,
  resolution: ProviderResolution = resolveContactProvider(),
  timeoutMs: number = CONTACT_PROVIDER_TIMEOUT_MS,
): Promise<SubmissionResult> {
  if (!resolution.configured || !resolution.url) {
    return { ok: false, message: "not-configured" };
  }

  const configuredResolution: ProviderResolution & { url: string } = {
    ...resolution,
    url: resolution.url,
  };
  const idempotencyKey = contactIdempotencyKey(submission);
  const firstAttempt = await submitProviderAttempt(
    submission,
    configuredResolution,
    idempotencyKey,
    timeoutMs,
  );
  if (!isRetryableProviderOutcome(firstAttempt)) {
    return firstAttempt;
  }
  return submitProviderAttempt(
    submission,
    configuredResolution,
    idempotencyKey,
    timeoutMs,
  );
}

function isRetryableProviderOutcome(result: SubmissionResult): boolean {
  const message = result.message;
  return (
    message === "provider-timeout" ||
    message === "provider-unreachable" ||
    message?.startsWith("provider-unreachable:") === true
  );
}

async function submitProviderAttempt(
  submission: ContactSubmission,
  resolution: ProviderResolution & { url: string },
  idempotencyKey: string,
  timeoutMs: number,
): Promise<SubmissionResult> {
  const signal = AbortSignal.timeout(
    Number.isFinite(timeoutMs)
      ? Math.max(0, timeoutMs)
      : CONTACT_PROVIDER_TIMEOUT_MS,
  );
  try {
    const response = await fetch(resolution.url, {
      method: "POST",
      redirect: "error",
      signal,
      headers: {
        "content-type": "application/json",
        "idempotency-key": idempotencyKey,
        ...(resolution.token
          ? { authorization: `Bearer ${resolution.token}` }
          : {}),
      },
      body: JSON.stringify({
        channel: submission.channel,
        name: submission.name,
        email: submission.email,
        subject: submission.subject ?? "general",
        message: submission.message,
        interest: submission.interest,
        submittedAt: new Date().toISOString(),
        idempotencyKey,
      }),
    });

    if (!response.ok) {
      return { ok: false, message: `provider-status-${response.status}` };
    }

    // A 2xx is NOT durable success on its own: the provider must return the
    // documented acknowledgment schema (see file header) or the send is
    // rejected, so a misconfigured webhook can't fake a recorded contact.
    const contentLength = response.headers?.get?.("content-length") ?? null;
    if (contentLength !== null) {
      const declared = Number(contentLength);
      if (Number.isFinite(declared) && declared > MAX_PROVIDER_RESPONSE_BYTES) {
        void response.body?.cancel?.();
        return { ok: false, message: "provider-acknowledgment-missing" };
      }
    }

    let parsed: unknown = null;
    try {
      const bodyResult = await readProviderResponseText(
        response,
        signal,
        MAX_PROVIDER_RESPONSE_BYTES,
      );
      if (bodyResult === "timeout") {
        return { ok: false, message: "provider-timeout" };
      }
      if (bodyResult === "too-large") {
        return { ok: false, message: "provider-acknowledgment-missing" };
      }
      parsed = JSON.parse(bodyResult);
    } catch {
      if (signal.aborted) {
        return { ok: false, message: "provider-timeout" };
      }
      parsed = null;
    }

    const acknowledgment = parseProviderAcknowledgment(parsed);
    if (!acknowledgment.acknowledged) {
      return {
        ok: false,
        message: "provider-acknowledgment-missing",
      };
    }

    return {
      ok: true,
      reference: acknowledgment.reference,
      ...(acknowledgment.duplicate ? { duplicate: true } : {}),
    };
  } catch (error) {
    if (signal.aborted) {
      return { ok: false, message: "provider-timeout" };
    }
    const message =
      error instanceof Error
        ? `provider-unreachable: ${error.name}`
        : "provider-unreachable";
    return { ok: false, message };
  }
}

interface ProviderAcknowledgment {
  /** True only when the body matches the documented acknowledgment schema. */
  acknowledged: boolean;
  /** Provider-supplied reference id, if any. Never fabricated by us. */
  reference?: string;
  duplicate?: boolean;
}

/**
 * Pure, dependency-free validator for the documented acknowledgment schema.
 * Returns `{ acknowledged: false }` for any 2xx body that does not prove
 * durable persistence — empty body, unrelated payload, missing flag, or a
 * `{ ok: true }` without a reference id.
 *
 * The schema accepts either the canonical `acknowledged: true` flag or the
 * legacy `ok: true` alias, and either a `reference` or an `id` field. See
 * the file header for the full contract.
 */
async function readProviderResponseText(
  response: Response,
  signal: AbortSignal,
  maxBytes: number,
): Promise<string | "too-large" | "timeout"> {
  if (signal.aborted) return "timeout";
  const reader = response.body?.getReader?.();
  if (!reader) {
    try {
      const text = await response.text();
      if (signal.aborted) return "timeout";
      if (new TextEncoder().encode(text).byteLength > maxBytes) {
        return "too-large";
      }
      return text;
    } catch (error) {
      if (signal.aborted) return "timeout";
      throw error;
    }
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      if (signal.aborted) {
        void reader.cancel();
        return "timeout";
      }
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        void reader.cancel();
        return "too-large";
      }
      chunks.push(value);
    }
  } catch (error) {
    if (signal.aborted) {
      void reader.cancel();
      return "timeout";
    }
    throw error;
  }
  if (signal.aborted) return "timeout";
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function parseProviderAcknowledgment(
  body: unknown,
): ProviderAcknowledgment {
  if (body === null || typeof body !== "object") {
    return { acknowledged: false };
  }

  const record = body as Record<string, unknown>;
  const canonical = record.acknowledged === true;
  const okAlias = record.ok === true;
  if (!canonical && !okAlias) {
    return { acknowledged: false };
  }

  const reference = readNonEmptyString(record.reference ?? record.id);
  if (okAlias && !canonical && reference === undefined) {
    return { acknowledged: false };
  }
  const result: ProviderAcknowledgment = { acknowledged: true, reference };
  if (record.duplicate === true) {
    result.duplicate = true;
  }
  return result;
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
