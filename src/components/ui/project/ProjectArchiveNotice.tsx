export const ARCHIVE_NOTICE =
  "This page is kept for existing links; the project is not in the current studio catalogue.";

export function ProjectArchiveNotice() {
  return (
    <p className="max-w-[42rem] border border-foreground/15 bg-foreground/[0.02] px-5 py-4 font-mono text-small leading-relaxed text-foreground/70">
      {ARCHIVE_NOTICE}
    </p>
  );
}
