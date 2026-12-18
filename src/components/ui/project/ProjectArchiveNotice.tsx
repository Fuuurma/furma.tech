import Link from "next/link";
import { PORTFOLIO_EXAMPLES_INDEX_HREF } from "@/lib/portfolio-examples";

export const ARCHIVE_NOTICE =
  "This page is kept for existing links; the project is not in the current studio catalogue.";

export function ProjectArchiveNotice() {
  return (
    <div className="max-w-[42rem] border border-foreground/15 bg-foreground/[0.02] px-5 py-4 font-mono text-small leading-relaxed text-foreground/70">
      <p>{ARCHIVE_NOTICE}</p>
      <Link
        href={PORTFOLIO_EXAMPLES_INDEX_HREF}
        className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-foreground underline underline-offset-4 transition-colors hover:text-foreground/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Try an example from current work
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
