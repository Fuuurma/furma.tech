export const CONTACT_FAILURE_EVENT = "contact_submit_failed";

export interface ContactFailureSignal {
  event: typeof CONTACT_FAILURE_EVENT;
  channel: "contact";
  reason: string;
  at: string;
}

const PROVIDER_STATUS_PATTERN = /^provider-status-\d{3}$/;

export function classifyContactFailure(message: unknown): string {
  if (typeof message !== "string") {
    return "unknown";
  }
  if (
    message === "not-configured" ||
    message === "provider-timeout" ||
    message === "provider-acknowledgment-missing"
  ) {
    return message;
  }
  if (
    message === "provider-unreachable" ||
    message.startsWith("provider-unreachable:")
  ) {
    return "provider-unreachable";
  }
  if (PROVIDER_STATUS_PATTERN.test(message)) {
    return message;
  }
  return "unknown";
}

export function contactFailureSignal(
  message: unknown,
  at: Date = new Date(),
): ContactFailureSignal {
  return {
    event: CONTACT_FAILURE_EVENT,
    channel: "contact",
    reason: classifyContactFailure(message),
    at: at.toISOString(),
  };
}

export function reportContactFailure(
  message: unknown,
  options?: { sink?: (line: string) => void; now?: () => Date },
): void {
  try {
    const now = options?.now ?? (() => new Date());
    const signal = contactFailureSignal(message, now());
    const line = JSON.stringify(signal);
    const sink = options?.sink ?? ((text: string) => console.error(text));
    sink(line);
  } catch {
    return;
  }
}
