import {
  PORTFOLIO_EXAMPLES,
  portfolioExampleFor,
} from "@/lib/portfolio-examples";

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
              className="group flex min-h-[44px] flex-wrap items-baseline gap-x-2 gap-y-0.5 py-3 font-mono text-small leading-snug text-foreground/75 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground md:grid md:grid-cols-[minmax(8rem,12rem)_minmax(0,1fr)_auto] md:items-baseline md:gap-x-4"
            >
              <span className="text-foreground">{example.projectName}</span>
              <span className="min-w-0"> — {example.action}</span>
              <span aria-hidden="true" className="text-foreground/70">
                →
              </span>
            </a>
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
    <p className="m-0 mt-8 border-t border-foreground/10 pt-3 font-mono text-meta leading-relaxed text-foreground/75">
      <a
        href={example.next.href}
        className="inline-flex min-h-[44px] items-center gap-2 text-foreground underline underline-offset-4 transition-colors hover:text-foreground/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        {example.next.label}
        <span aria-hidden="true">→</span>
      </a>
    </p>
  );
}
