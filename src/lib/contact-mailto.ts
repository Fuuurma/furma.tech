export interface ContactDraft {
  name: string;
  email: string;
  message: string;
  interestName?: string;
}

export const CONTACT_EMAIL = "hello@furma.tech";

export type LetterCopyOutcome = "copied" | "manual";

export interface ClipboardWriter {
  writeText(text: string): Promise<void>;
}

export function contactDraftBody(draft: ContactDraft): string {
  return [
    `Name: ${draft.name}`,
    `Email: ${draft.email}`,
    ...(draft.interestName ? [`Product: ${draft.interestName}`] : []),
    "",
    draft.message,
  ].join("\n");
}

function contactDraftSubject(draft: ContactDraft): string {
  return draft.interestName
    ? `Furma.tech — ${draft.interestName}`
    : "Furma.tech — message";
}

export function contactDraftMailto(draft: ContactDraft): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(contactDraftSubject(draft))}&body=${encodeURIComponent(contactDraftBody(draft))}`;
}

export function copyDraftLetter(
  draft: ContactDraft,
  clipboard: ClipboardWriter | undefined,
  isCurrent: () => boolean,
  onSettled: (outcome: LetterCopyOutcome | null) => void,
): void {
  const text = contactDraftBody(draft);
  function settle(outcome: LetterCopyOutcome) {
    onSettled(isCurrent() ? outcome : null);
  }
  if (!clipboard) {
    settle("manual");
    return;
  }
  let pending: Promise<void>;
  try {
    pending = clipboard.writeText(text);
  } catch {
    settle("manual");
    return;
  }
  void pending.then(
    () => settle("copied"),
    () => settle("manual"),
  );
}
