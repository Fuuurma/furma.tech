"use client";

import { useEffect } from "react";
import type { PortfolioExampleId } from "@/lib/portfolio-examples";
import { trackEvent } from "@/lib/track-event";
import { BloxsProvenance } from "@/components/portfolio/BloxsProvenance";
import { GambitTurn } from "@/components/portfolio/GambitTurn";
import { BurnedPrivacyCheck } from "@/components/portfolio/BurnedPrivacyCheck";
import { BenxerWeigh } from "@/components/portfolio/BenxerWeigh";
import { TriailAnswerSheet } from "@/components/portfolio/TriailAnswerSheet";
import { LinkUpConsentGate } from "@/components/portfolio/LinkUpConsentGate";
import { QArtScanCheck } from "@/components/portfolio/QArtScanCheck";
import { RenfeMeasurement } from "@/components/portfolio/RenfeMeasurement";
import { VanishingTurn } from "@/components/portfolio/VanishingTurn";

const EXAMPLE_COMPONENTS = {
  "tic-tac-toe": VanishingTurn,
  "gambit-deck": GambitTurn,
  "burned": BurnedPrivacyCheck,
  "benxer": BenxerWeigh,
  "triail": TriailAnswerSheet,
  "qart": QArtScanCheck,
  "bloxs": BloxsProvenance,
  "putarenfe": RenfeMeasurement,
  "linkup": LinkUpConsentGate,
};

interface FitTryInlineProps {
  readonly projectId: PortfolioExampleId;
  readonly projectName: string;
}

export function FitTryInline({ projectId, projectName }: FitTryInlineProps) {
  useEffect(() => {
    trackEvent("fit_try_inline_open", { product: projectId });
  }, [projectId]);

  const Example = EXAMPLE_COMPONENTS[projectId];

  return (
    <section
      aria-label={`Try ${projectName} here`}
      className="mt-6 border-t border-foreground/10 pt-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h4 className="plastic-label m-0">Try it here</h4>
        <p className="m-0 max-w-2xl font-mono text-meta leading-relaxed text-foreground/70">
          This is the same example as the case page, and it persists nothing.
        </p>
      </div>
      <Example />
    </section>
  );
}
