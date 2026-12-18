import type { PortfolioExample } from "@/lib/portfolio-examples";
import { buildTryWrite, tryWriteHref } from "@/lib/try-write";

interface TryWriteLinkProps {
  example: PortfolioExample;
}

export function TryWriteLink({ example }: TryWriteLinkProps) {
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
