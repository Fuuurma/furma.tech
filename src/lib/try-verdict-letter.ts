import { insertBriefIntoMessage } from "./try-letter-brief";
import { bloxsVerdictParagraphFromEncoded } from "./bloxs-verdict-travel";
import { QART_VERDICT_PARAGRAPHS } from "./qart-verdict-travel";

const MAX_VERDICT_CODE_LENGTH = 1600;
const CONTACT_HREF = "/#contact";
const CONTACT_ANCHOR = "#contact";

const VERDICT_PARAGRAPHS: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  putarenfe: {
    "on-time":
      "I checked my own times on the Renfe case page: the honest verdict was on time.",
    early:
      "I checked my own times on the Renfe case page: the honest verdict was early.",
    late:
      "I checked my own times on the Renfe case page: the honest verdict was late.",
    unknown:
      "I checked my own times on the Renfe case page: the honest verdict was unknown.",
  },
  qart: QART_VERDICT_PARAGRAPHS,
  triail: {
    separating:
      "I graded my own answers on the Triail page: the honest verdict was separating.",
    "not-separating":
      "I graded my own answers on the Triail page: the honest verdict was not separating.",
  },
};

export interface VerdictCode {
  readonly productId: string;
  readonly kind: string;
}

export function verdictParagraphFor(
  productId: string,
  kind: string,
): string | null {
  if (productId === "bloxs") {
    return bloxsVerdictParagraphFromEncoded(kind);
  }
  if (!Object.hasOwn(VERDICT_PARAGRAPHS, productId)) return null;
  const product = VERDICT_PARAGRAPHS[productId];
  if (!Object.hasOwn(product, kind)) return null;
  return product[kind] ?? null;
}

export function verdictCodeFor(
  productId: string,
  kind: string,
): string | null {
  if (verdictParagraphFor(productId, kind) === null) return null;
  const code = `${productId}:${kind}`;
  return code.length <= MAX_VERDICT_CODE_LENGTH ? code : null;
}

export function parseVerdictCode(
  raw: string | null | undefined,
): VerdictCode | null {
  if (!raw || raw.length > MAX_VERDICT_CODE_LENGTH) return null;
  const separator = raw.indexOf(":");
  if (
    separator <= 0 ||
    separator !== raw.lastIndexOf(":") ||
    separator === raw.length - 1
  ) {
    return null;
  }
  const productId = raw.slice(0, separator);
  const kind = raw.slice(separator + 1);
  if (verdictCodeFor(productId, kind) !== raw) return null;
  return { productId, kind };
}

export function verdictCodeFromContactHash(hash: string): string | null {
  if (hash !== CONTACT_ANCHOR && !hash.startsWith(`${CONTACT_ANCHOR}?`)) {
    return null;
  }
  const query = hash.startsWith(`${CONTACT_ANCHOR}?`)
    ? hash.slice(CONTACT_ANCHOR.length + 1)
    : "";
  const params = new URLSearchParams(query);
  if (params.getAll("verdict").length !== 1) return null;
  const parsed = parseVerdictCode(params.get("verdict"));
  return parsed ? `${parsed.productId}:${parsed.kind}` : null;
}

export function verdictLetterHref(
  baseHref: string | null | undefined,
  productId: string,
  kind: string,
): string | null {
  const code = verdictCodeFor(productId, kind);
  if (!code || !baseHref) return null;
  if (baseHref !== CONTACT_HREF && !baseHref.startsWith(`${CONTACT_HREF}?`)) {
    return null;
  }
  const separator = baseHref.includes("?") ? "&" : "?";
  return `${baseHref}${separator}verdict=${code}`;
}

export function insertVerdictIntoMessage(
  message: string,
  code: string | null | undefined,
): { message: string; overflow: boolean } {
  const parsed = parseVerdictCode(code);
  const paragraph = parsed && verdictParagraphFor(parsed.productId, parsed.kind);
  if (!paragraph || message.includes(paragraph)) {
    return { message, overflow: false };
  }
  const inserted = insertBriefIntoMessage(message, paragraph);
  return { message: inserted.message, overflow: inserted.overflow };
}
