/**
 * Server actions for contact.
 *
 * Truthfulness contract (VAL-STATIC-FUR-002 / 003):
 * - Input is always validated; invalid input is rejected with field errors.
 * - Every submission is rate-limited per identifier (fail closed when exceeded).
 * - Success is returned ONLY when a configured durable provider accepts and
 *   records the submission. With no provider configured — or on any provider /
 *   network failure — the action returns a non-success with a truthful message
 *   that points to the direct-contact alternative. A receipt id is
 *   never fabricated: it only appears when the provider returns one.
 */

"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { contactFormSchema, validateForm } from "./schemas";
import { checkScopedRateLimit } from "./rate-limit";
import { checkWorkerRateLimitBindings } from "./worker-rate-limit";
import {
  resolveContactProvider,
  submitToProvider,
  type ContactSubmission,
} from "./contact-provider";
import { reportContactFailure } from "./contact-failure-signal";
import { resolveCallerOrigin } from "./caller-origin";
import { isSameOriginServerAction } from "./request-origin.ts";

interface ServerActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const CONTACT_RATE_LIMIT = 5;
const CONTACT_RATE_WINDOW_MS = 60_000;
// The caller scope binds the network origin, so rotating addresses cannot
// dilute the per-address throttle (FURMA-CONTACT-RATE-BOUND-01). Generous
// enough for a shared office NAT, tight enough that rotation buys nothing.
const CALLER_RATE_LIMIT = 15;
const CALLER_RATE_WINDOW_MS = 60_000;
const FALLBACK_CALLER = "anonymous";

/**
 * Truthful copy shown when no durable provider is configured (or the provider
 * fails). Never claims success, enrollment, or a receipt — always offers the
 * direct mailto alternative so the visitor still has a working contact path.
 */
const PROVIDER_UNAVAILABLE_MESSAGE =
  "We couldn't record your message right now. Email hello@furma.tech directly and we'll reply within 48 hours.";
const PROVIDER_TIMEOUT_MESSAGE =
  "We couldn't confirm that your message was recorded. Email hello@furma.tech directly and we'll reply within 48 hours.";
const RATE_LIMIT_MESSAGE =
  "Too many attempts — please wait a minute and try again, or email hello@furma.tech directly.";

function rateLimitIdentifier(formData: FormData): string {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  return email || "anonymous";
}

/**
 * Two scopes per submission: the address and the caller. Both must allow
 * before anything is recorded, so a fresh address behind an exhausted
 * caller is still throttled (FURMA-CONTACT-RATE-BOUND-01).
 */
function contactScopes(channel: "contact", email: string, caller: string) {
  return [
    {
      key: `${channel}:${email || "anonymous"}`,
      limit: CONTACT_RATE_LIMIT,
      windowMs: CONTACT_RATE_WINDOW_MS,
    },
    {
      key: `${channel}:caller:${caller}`,
      limit: CALLER_RATE_LIMIT,
      windowMs: CALLER_RATE_WINDOW_MS,
    },
  ];
}

const CONTACT_LENGTH_FIELDS = ["name", "email", "message"] as const;

type ContactLengthField = (typeof CONTACT_LENGTH_FIELDS)[number];

function codePointLength(value: string): number {
  return [...value].length;
}

function hasOversizedContactField(
  data: Record<ContactLengthField, string>,
): boolean {
  return CONTACT_LENGTH_FIELDS.some((field) => {
    const maximum = contactFormSchema.shape[field].maxLength;
    return maximum !== null && codePointLength(data[field].trim()) > maximum;
  });
}

function fieldErrorMap(
  errors: Record<string, string[]>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).map(([key, messages]) => [
      key,
      messages[0] ?? "Invalid value",
    ]),
  );
}

export async function submitContactForm(
  formData: FormData,
): Promise<ServerActionResponse> {
  const requestHeaders = await headers();
  if (!isSameOriginServerAction(requestHeaders)) {
    return { success: false, error: PROVIDER_UNAVAILABLE_MESSAGE };
  }

  const interestResult = contactFormSchema.shape.interest.safeParse(
    String(formData.get("interest") ?? "") || undefined,
  );
  const data = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    subject: String(formData.get("subject") ?? "general") || "general",
    interest: interestResult.success ? interestResult.data : "all",
    message: String(formData.get("message") ?? ""),
  };

  const validation = validateForm(contactFormSchema, data);
  if (validation.errors) {
    const fieldErrors = fieldErrorMap(validation.errors);
    const first =
      Object.values(fieldErrors)[0] ??
      "Please check the form and try again.";
    return {
      success: false,
      error: hasOversizedContactField(data)
        ? PROVIDER_UNAVAILABLE_MESSAGE
        : first,
      fieldErrors,
    };
  }
  if (!validation.data) {
    return { success: false, error: "Please check the form and try again." };
  }

  const email = rateLimitIdentifier(formData);
  const caller = resolveCallerOrigin(requestHeaders);
  const scopes = contactScopes("contact", email, caller);
  const [emailEntry, callerEntry] = scopes;
  const gate = await checkWorkerRateLimitBindings([
    { name: "CONTACT_CALLER_RATE_LIMITER", key: callerEntry.key },
    { name: "CONTACT_EMAIL_RATE_LIMITER", key: emailEntry.key },
  ]);
  const rateLimited =
    gate === "denied" ||
    (gate === "fallback" &&
      !checkScopedRateLimit(
        contactScopes("contact", email, FALLBACK_CALLER),
      ).allowed);
  if (rateLimited) {
    return { success: false, error: RATE_LIMIT_MESSAGE };
  }

  const validated = validation.data;
  const submission: ContactSubmission = {
    channel: "contact",
    name: validated.name,
    email: validated.email,
    subject: validated.subject,
    interest: validated.interest,
    message: validated.message,
  };

  const result = await submitToProvider(submission, resolveContactProvider());
  if (!result.ok) {
    // Fail closed: no fabricated receipt, no false enrollment.
    reportContactFailure(result.message);
    return {
      success: false,
      error:
        result.message === "provider-timeout"
          ? PROVIDER_TIMEOUT_MESSAGE
          : PROVIDER_UNAVAILABLE_MESSAGE,
    };
  }

  revalidatePath("/");
  return {
    success: true,
    data: {
      ...(result.reference ? { messageId: result.reference } : {}),
      ...(result.duplicate === true ? { duplicate: true } : {}),
    },
  };
}
