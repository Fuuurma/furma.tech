import { createHash } from "node:crypto";

export interface ContactIdempotencyInput {
  channel: string;
  name?: string;
  email: string;
  subject?: string;
  message: string;
  interest?: string;
  submittedAt?: string;
}

export function contactIdempotencyKey(
  submission: ContactIdempotencyInput,
): string {
  const message = submission.message.replace(/\r\n?/g, "\n").trim();
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        submission.channel,
        submission.email.trim().toLowerCase(),
        submission.subject ?? "general",
        submission.interest ?? "all",
        message,
      ]),
    )
    .digest("hex");
  return `contact-${digest.slice(0, 32)}`;
}
