import {
  portfolioExampleFor,
  type PortfolioExampleId,
} from "@/lib/portfolio-examples";
import { TryLink } from "@/components/portfolio/TryLink";

export interface TryWrite {
  readonly interest: PortfolioExampleId;
  readonly tried: PortfolioExampleId;
  readonly projectName: string;
  readonly line: string;
}

export function buildTryWrite(example: {
  readonly projectId: string;
}): TryWrite | undefined {
  if (!example.projectId || example.projectId.length > 64) return undefined;
  const catalogue = portfolioExampleFor(example.projectId);
  if (!catalogue) return undefined;
  return {
    interest: catalogue.projectId,
    tried: catalogue.projectId,
    projectName: catalogue.projectName,
    line: `I tried the ${catalogue.projectName} example: ${catalogue.action}.`,
  };
}

export function tryWriteForTried(tried: string): TryWrite | undefined {
  if (!tried || tried.length > 64) return undefined;
  return buildTryWrite({ projectId: tried });
}

export function tryWriteHref(write: TryWrite): string {
  const params = new URLSearchParams();
  params.set("interest", write.interest);
  params.set("tried", write.tried);
  return `/#contact?${params.toString()}`;
}

export function triedFromContactHash(hash: string): string | undefined {
  if (hash !== "#contact" && !hash.startsWith("#contact?")) return undefined;
  const query = hash.startsWith("#contact?")
    ? hash.slice("#contact?".length)
    : "";
  const raw = new URLSearchParams(query).get("tried");
  if (!raw) return undefined;
  return tryWriteForTried(raw)?.tried;
}

export function contactLocationWithTried(
  location: { pathname: string; search: string; hash: string },
  tried: string | undefined,
): { pathname: string; search: string; hash: string } {
  const hash = location.hash;
  if (hash !== "#contact" && !hash.startsWith("#contact?")) return location;
  const params = new URLSearchParams(
    hash.startsWith("#contact?") ? hash.slice("#contact?".length) : "",
  );
  const valid = tried && tryWriteForTried(tried) ? tried : undefined;
  if ((params.get("tried") ?? undefined) === valid) return location;
  params.delete("tried");
  if (valid) params.set("tried", valid);
  const fragment = params.toString();
  return {
    ...location,
    hash: fragment ? `#contact?${fragment}` : "#contact",
  };
}

export function triedLineMessage(message: string, line: string): string {
  if (message === line || message.startsWith(`${line}\n`)) return message;
  return message ? `${line}\n\n${message}` : line;
}

export function TryWriteLink({ exampleId }: { exampleId: string }) {
  const example = portfolioExampleFor(exampleId);
  if (!example) return null;
  const write = buildTryWrite(example);
  if (!write) return null;

  return (
    <a
      href={tryWriteHref(write)}
      className="inline-flex min-h-[44px] items-center gap-2 text-foreground underline underline-offset-4 transition-colors hover:text-foreground/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      <span>Write about {write.projectName}</span>
      <span aria-hidden="true">→</span>
    </a>
  );
}

interface PortfolioExampleContinuationProps {
  exampleId: string;
}

export function PortfolioExampleContinuation({
  exampleId,
}: PortfolioExampleContinuationProps) {
  const example = portfolioExampleFor(exampleId);
  if (!example) return null;

  return (
    <div className="mt-8 border-t border-foreground/10 pt-3 font-mono text-meta leading-relaxed text-foreground/75">
      <p className="m-0 flex flex-wrap items-center gap-x-6">
        <a
          href={example.next.href}
          className="inline-flex min-h-[44px] items-center gap-2 text-foreground underline underline-offset-4 transition-colors hover:text-foreground/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {example.next.label}
          <span aria-hidden="true">→</span>
        </a>
      </p>
      <TryLink
        projectId={example.projectId}
        projectName={example.projectName}
      />
    </div>
  );
}
