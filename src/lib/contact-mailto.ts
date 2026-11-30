export interface ContactDraft {
  name: string;
  email: string;
  message: string;
  interestName?: string;
}

export function contactDraftMailto(draft: ContactDraft): string {
  const subject = draft.interestName
    ? `Furma.tech — ${draft.interestName}`
    : "Furma.tech — message";
  const body = [
    `Name: ${draft.name}`,
    `Email: ${draft.email}`,
    ...(draft.interestName ? [`Product: ${draft.interestName}`] : []),
    "",
    draft.message,
  ].join("\n");
  return `mailto:hello@furma.tech?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
