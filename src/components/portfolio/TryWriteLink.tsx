import { contactLocationUrl } from "@/lib/contact-link";
import { portfolioExampleFor } from "@/lib/portfolio-examples";
import { buildTryWrite } from "@/lib/try-write";

interface TryWriteLinkProps {
  exampleId: string;
}

export function TryWriteLink({ exampleId }: TryWriteLinkProps) {
  const example = portfolioExampleFor(exampleId);
  if (!example) return null;
  const write = buildTryWrite(example);
  if (!write) return null;
  const href =
    contactLocationUrl(
      { pathname: "/", search: "", hash: "#contact" },
      { contact: true, interest: example.projectId, tried: write.tried },
    ) ?? "/#contact";
  return (
    <p className="m-0 mt-8 border-t border-foreground/10 pt-3 font-mono text-meta leading-relaxed text-foreground/75">
      <a
        href={href}
        className="inline-flex min-h-[44px] items-center gap-2 text-foreground underline underline-offset-4 transition-colors hover:text-foreground/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Write about the {example.projectName} example
        <span aria-hidden="true">→</span>
      </a>
    </p>
  );
}
