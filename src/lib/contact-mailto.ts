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

export interface ContactClipboard {
  writeText(text: string): Promise<void>;
}

export type ContactCopyOutcome =
  | { kind: "copied"; text: string }
  | { kind: "manual"; text: string };

export interface ContactCopyHandoff {
  copy(
    draft: ContactDraft,
    onOutcome: (outcome: ContactCopyOutcome) => void,
  ): Promise<void>;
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
  const subject = draft.interestName
    ? `Furma.tech — ${draft.interestName}`
    : "Furma.tech — message";
  return `mailto:hello@furma.tech?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(contactDraftBody(draft))}`;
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
  return {
    copy(draft, onOutcome) {
      const ticket = ++generation;
      const text = contactDraftBody(draft);
      let clipboard: ContactClipboard | null | undefined;
      try {
        clipboard = getClipboard();
      } catch {
        clipboard = undefined;
      }
      if (!clipboard || typeof clipboard.writeText !== "function") {
        if (ticket === generation) onOutcome({ kind: "manual", text });
        return Promise.resolve();
      }
      let pending: Promise<void>;
      try {
        pending = clipboard.writeText(text);
      } catch {
        if (ticket === generation) onOutcome({ kind: "manual", text });
        return Promise.resolve();
      }
      return Promise.resolve(pending).then(
        () => {
          if (ticket === generation) onOutcome({ kind: "copied", text });
        },
        () => {
          if (ticket === generation) onOutcome({ kind: "manual", text });
        },
      );
    },
    invalidate() {
      generation += 1;
    },
  };
}
