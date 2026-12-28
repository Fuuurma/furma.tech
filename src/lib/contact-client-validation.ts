import type { ContactInterest, ContactInterestField } from "./contact-link.ts";
import { HOME_PROJECTS } from "./home-projects.ts";

type ContactFormInput = {
  name: unknown;
  email: unknown;
  subject: unknown;
  interest: unknown;
  message: unknown;
};

type ContactFormData = {
  name: string;
  email: string;
  subject: "partnership" | "general";
  interest: ContactInterest;
  message: string;
};

type ValidationResult<T> = {
  success: boolean;
  data?: T;
  errors?: Record<string, string[]>;
};

const ALLOWED_INTEREST_VALUES = [
  ...HOME_PROJECTS.map((project) => project.id),
  "all",
] as const;

const ALLOWED_INTERESTS = new Set<string>(ALLOWED_INTEREST_VALUES);

const EMAIL_PATTERN =
  /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

function parseInterest(input: unknown): { success: true; data: ContactInterest } | { success: false } {
  if (input === undefined) {
    return { success: true, data: "all" };
  }
  if (typeof input === "string" && ALLOWED_INTERESTS.has(input)) {
    return { success: true, data: input as ContactInterest };
  }
  return { success: false };
}

export const contactInterestField: ContactInterestField = {
  safeParse(input: unknown) {
    return parseInterest(input);
  },
};

function readString(
  value: unknown,
): { present: true; value: string } | { present: false } {
  if (typeof value === "string") {
    return { present: true, value };
  }
  return { present: false };
}

function codePointLength(value: string): number {
  return Array.from(value).length;
}

export function validateContactFormClient(
  data: unknown,
): ValidationResult<ContactFormData> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {
      success: false,
      errors: {
        root: [`Invalid input: expected object, received ${describeType(data)}`],
      },
    };
  }

  const source = data as Partial<ContactFormInput>;
  const errors: Record<string, string[]> = {};
  const name = readString(source.name);
  const email = readString(source.email);
  const message = readString(source.message);
  const subjectValue = source.subject;
  const interestValue = source.interest;

  const trimmedName = name.present ? name.value.trim() : "";
  const trimmedEmail = email.present ? email.value.trim() : "";
  const trimmedMessage = message.present ? message.value.trim() : "";

  if (!name.present) {
    errors.name = ["Invalid input: expected string, received " + describeType(source.name)];
  } else if (codePointLength(trimmedName) < 2) {
    errors.name = ["Name must be at least 2 characters"];
  } else if (codePointLength(trimmedName) > 100) {
    errors.name = ["Name must be less than 100 characters"];
  }

  if (!email.present) {
    errors.email = ["Invalid input: expected string, received " + describeType(source.email)];
  } else {
    const emailErrors: string[] = [];
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      emailErrors.push("Please enter a valid email address");
    }
    if (codePointLength(trimmedEmail) > 254) {
      emailErrors.push("Email must be 254 characters or fewer");
    }
    if (emailErrors.length > 0) {
      errors.email = emailErrors;
    }
  }

  let subject: "partnership" | "general" = "general";
  if (subjectValue === undefined) {
    subject = "general";
  } else if (subjectValue === "general" || subjectValue === "partnership") {
    subject = subjectValue;
  } else {
    errors.subject = [
      'Invalid option: expected one of "partnership"|"general"',
    ];
  }

  const interestResult = parseInterest(interestValue);
  if (!interestResult.success) {
    errors.interest = [
      `Invalid option: expected one of ${ALLOWED_INTEREST_VALUES.map((value) => `"${value}"`).join("|")}`,
    ];
  }

  if (!message.present) {
    errors.message = ["Invalid input: expected string, received " + describeType(source.message)];
  } else if (codePointLength(trimmedMessage) < 10) {
    errors.message = ["Message must be at least 10 characters"];
  } else if (codePointLength(trimmedMessage) > 2000) {
    errors.message = ["Message must be less than 2000 characters"];
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    data: {
      name: trimmedName,
      email: trimmedEmail,
      subject,
      interest: (interestResult as { success: true; data: ContactInterest }).data,
      message: trimmedMessage,
    },
  };
}

function describeType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}
