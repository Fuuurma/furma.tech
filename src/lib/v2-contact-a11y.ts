export const V2_CONTACT_FIELD_ORDER = ["name", "email", "message"] as const;

export type V2ContactField = (typeof V2_CONTACT_FIELD_ORDER)[number];

export const V2_CONTACT_FIELD_IDS: Record<
  V2ContactField,
  { input: string; error: string }
> = {
  name: { input: "v2-name", error: "v2-name-error" },
  email: { input: "v2-email", error: "v2-email-error" },
  message: { input: "v2-message", error: "v2-message-error" },
};

export function firstInvalidV2Field(
  fieldErrors: Record<string, string> | undefined,
): V2ContactField | null {
  return V2_CONTACT_FIELD_ORDER.find((field) => fieldErrors?.[field]) ?? null;
}

export function describedByFor(
  field: V2ContactField,
  fieldErrors: Record<string, string> | undefined,
): string | undefined {
  return fieldErrors?.[field] ? V2_CONTACT_FIELD_IDS[field].error : undefined;
}
