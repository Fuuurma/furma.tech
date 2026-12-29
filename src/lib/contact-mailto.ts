export interface ContactDraft {
  name: string;
  email: string;
  message: string;
  interestName?: string;
}

export interface ContactLetter {
  name: string;
  email: string;
  message: string;
}

export const CONTACT_EMAIL = "hello@furma.tech";

export interface ContactClipboard {
  writeText(text: string): Promise<void>;
}

export type ContactCopyOutcome =
  | { kind: "copied" }
  | { kind: "manual" };

export interface ContactCopyHandoff {
  copy(
    draft: ContactDraft,
    onOutcome: (outcome: ContactCopyOutcome) => void,
  ): boolean;
  invalidate(): void;
}

export function updateContactLetter(
  letter: ContactLetter,
  field: keyof ContactLetter,
  value: string,
): ContactLetter {
  return { ...letter, [field]: value };
}

export function contactLetterDraft(
  letter: ContactLetter,
  interestProject?: { name: string } | null,
): ContactDraft {
  return {
    name: letter.name,
    email: letter.email,
    message: letter.message,
    interestName: interestProject?.name,
  };
}

export function earlyLookMessage(
  project: { name: string; live?: string } | null | undefined,
): string | null {
  if (!project || project.live) return null;
  return `Let me know when ${project.name} opens.`;
}

function contactDraftSubject(draft: ContactDraft): string {
  return draft.interestName
    ? `Furma.tech — ${draft.interestName}`
    : "Furma.tech — message";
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

export function contactDraftMailto(draft: ContactDraft): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(contactDraftSubject(draft))}&body=${encodeURIComponent(contactDraftBody(draft))}`;
}

export function contactDraftPlainText(draft: ContactDraft): string {
  return [
    `To: ${CONTACT_EMAIL}`,
    `Subject: ${contactDraftSubject(draft)}`,
    "",
    contactDraftBody(draft),
  ].join("\n");
}

function browserClipboard(): ContactClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

export function createContactCopyHandoff(
  getClipboard: () => ContactClipboard | null | undefined = browserClipboard,
): ContactCopyHandoff {
  let generation = 0;
  let writing = false;
  return {
    copy(draft, onOutcome) {
      if (writing) return false;
      writing = true;
      const ticket = generation;
      const text = contactDraftPlainText(draft);
      const settle = (outcome: ContactCopyOutcome) => {
        writing = false;
        if (ticket === generation) onOutcome(outcome);
      };
      let clipboard: ContactClipboard | null | undefined;
      try {
        clipboard = getClipboard();
      } catch {
        clipboard = undefined;
      }
      if (!clipboard || typeof clipboard.writeText !== "function") {
        settle({ kind: "manual" });
        return false;
      }
      let pending: Promise<void>;
      try {
        pending = clipboard.writeText(text);
      } catch {
        settle({ kind: "manual" });
        return false;
      }
      void Promise.resolve(pending).then(
        () => settle({ kind: "copied" }),
        () => settle({ kind: "manual" }),
      );
      return true;
    },
    invalidate() {
      generation += 1;
    },
  };
}
