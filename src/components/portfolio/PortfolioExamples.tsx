import {
  PORTFOLIO_EXAMPLES,
  portfolioExampleFor,
  type PortfolioExample,
  type PortfolioExampleId,
} from "@/lib/portfolio-examples";
import { TryLink } from "@/components/portfolio/TryLink";
import { TryTakeaway } from "@/components/portfolio/TryTakeaway";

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

  const write = buildTryWrite({ projectId: example.projectId });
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

export function PortfolioExamplesNav() {
  return (
    <nav
      id="examples"
      aria-labelledby="portfolio-examples-title"
      className="relative z-[2] border-b border-foreground/10 bg-background px-6 py-5 md:px-12 md:py-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p id="portfolio-examples-title" className="plastic-label m-0">
          Try an example
        </p>
        <p className="m-0 font-mono text-label text-foreground/70">
          Local examples, not live products.
        </p>
      </div>
      <ul className="m-0 mt-3 flex list-none flex-col p-0">
        {PORTFOLIO_EXAMPLES.map((example) => (
          <li
            key={example.projectId}
            className="border-t border-foreground/10 last:border-b"
          >
            <a
              href={example.href}
              className="group grid min-h-[44px] grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-y-0.5 py-3 font-mono text-small leading-snug text-foreground/75 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground md:grid-cols-[6rem_minmax(0,1fr)_auto]"
            >
              <span className="col-span-2 col-start-1 row-start-1 text-foreground md:col-span-1">
                {example.projectName}
              </span>
              <span className="col-start-2 row-start-2 min-w-0 md:row-start-1">
                {" — "}
                {example.action}
              </span>
              <span
                aria-hidden="true"
                className="col-start-3 row-start-1 text-foreground/70"
              >
                →
              </span>
            </a>
            <div className="flex flex-wrap items-start justify-end gap-x-6 gap-y-1">
              <TryLink
                projectId={example.projectId}
                projectName={example.projectName}
                noteEditable={false}
              />
              <TryTakeaway
                projectId={example.projectId}
                projectName={example.projectName}
              />
            </div>
          </li>
        ))}
      </ul>
    </nav>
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
