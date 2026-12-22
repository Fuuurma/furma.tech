import { FIT_CHECK_QUESTIONS, type FitAnswers } from "./fit-check";

export const FIT_HASH_PREFIX = "#fit=";

const FIT_SEGMENT_PREFIX = FIT_HASH_PREFIX.slice(1);
const ANSWER_SEPARATOR = ".";
const SEGMENT_SEPARATOR = "&";

function isOptionValue(questionId: keyof FitAnswers, value: string): boolean {
  const question = FIT_CHECK_QUESTIONS.find((entry) => entry.id === questionId);
  return (
    question?.options.some((option) => option.value === value) ?? false
  );
}

function completeAnswers(answers: Partial<FitAnswers>): FitAnswers | null {
  const { need, material, readiness } = answers;
  if (need === undefined || material === undefined || readiness === undefined) {
    return null;
  }
  if (!isOptionValue("need", need)) return null;
  if (!isOptionValue("material", material)) return null;
  if (!isOptionValue("readiness", readiness)) return null;
  return { need, material, readiness };
}

export function encodeFitHash(answers: Partial<FitAnswers>): string | null {
  const complete = completeAnswers(answers);
  if (!complete) return null;
  const payload = [complete.need, complete.material, complete.readiness]
    .map((value) => encodeURIComponent(value))
    .join(ANSWER_SEPARATOR);
  return `${FIT_HASH_PREFIX}${payload}`;
}

function decodePart(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

function hashSegments(hash: string): string[] | null {
  if (typeof hash !== "string" || !hash.startsWith("#")) return null;
  return hash
    .slice(1)
    .split(SEGMENT_SEPARATOR)
    .filter((segment) => segment.length > 0);
}

export function decodeFitHash(hash: string): FitAnswers | null {
  const segments = hashSegments(hash);
  if (!segments) return null;
  const segment = segments.find((entry) =>
    entry.startsWith(FIT_SEGMENT_PREFIX),
  );
  if (!segment) return null;
  const parts = segment
    .slice(FIT_SEGMENT_PREFIX.length)
    .split(ANSWER_SEPARATOR);
  if (parts.length !== 3) return null;
  const need = decodePart(parts[0]);
  const material = decodePart(parts[1]);
  const readiness = decodePart(parts[2]);
  if (need === null || material === null || readiness === null) return null;
  if (!isOptionValue("need", need)) return null;
  if (!isOptionValue("material", material)) return null;
  if (!isOptionValue("readiness", readiness)) return null;
  return { need, material, readiness };
}

export function withFitHash(hash: string, token: string | null): string {
  if (hash !== "" && !hash.startsWith("#")) return hash;
  if (token !== null && !token.startsWith(FIT_HASH_PREFIX)) return hash;
  const segments =
    hash === ""
      ? []
      : hash
          .slice(1)
          .split(SEGMENT_SEPARATOR)
          .filter((segment) => segment.length > 0);
  const next: string[] = [];
  let placed = false;
  for (const segment of segments) {
    if (!segment.startsWith(FIT_SEGMENT_PREFIX)) {
      next.push(segment);
      continue;
    }
    if (token !== null && !placed) {
      next.push(token.slice(1));
      placed = true;
    }
  }
  if (token !== null && !placed) next.push(token.slice(1));
  return next.length === 0 ? "" : `#${next.join(SEGMENT_SEPARATOR)}`;
}

export function fitShareHref(
  href: string,
  answers: Partial<FitAnswers>,
): string | null {
  const token = encodeFitHash(answers);
  if (token === null) return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  url.hash = withFitHash(url.hash, token);
  return url.toString();
}
