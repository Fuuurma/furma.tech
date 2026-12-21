"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { ContactInterest } from "@/lib/contact-link";
import {
  composeCommissionBrief,
  type CommissionBrief as CommissionBriefValue,
} from "@/lib/commission-brief";
import { commissionHandoffFromHash } from "@/lib/fit-check-commission-handoff";
import {
  PORTFOLIO_EXAMPLES,
  portfolioExampleFor,
  type PortfolioExampleId,
} from "@/lib/portfolio-examples";
import { trackEvent } from "@/lib/track-event";
import { cn } from "@/lib/utils";
import { CommissionExcerpts } from "@/components/home/CommissionExcerpts";

export function CommissionBrief({
  onUseBrief,
}: {
  onUseBrief: (text: string, interest: ContactInterest) => void;
}) {
  const [goal, setGoal] = useState("");
  const [proofId, setProofId] = useState("");
  const [timing, setTiming] = useState("");
  const [manualText, setManualText] = useState("");
  const [manuallyEdited, setManuallyEdited] = useState(false);
  const [usedInterest, setUsedInterest] = useState<ContactInterest | null>(
    null,
  );
  const [pickerKey, setPickerKey] = useState(0);
  const goalRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const read = () => {
      const handoff = commissionHandoffFromHash(window.location.hash);
      if (!handoff) return;
      setGoal((current) => (current === "" ? handoff.goal : current));
      setProofId((current) => (current === "" ? handoff.proofId : current));
    };
    read();
  }, []);

  const composed: CommissionBriefValue | null = useMemo(
    () =>
      composeCommissionBrief({
        goal,
        proofId: proofId ? (proofId as PortfolioExampleId) : null,
        timing,
      }),
    [goal, proofId, timing],
  );

  const previewText = manuallyEdited ? manualText : (composed?.text ?? "");

  function handlePreviewChange(value: string) {
    setManuallyEdited(true);
    setManualText(value);
  }

  function handleStartOver() {
    setGoal("");
    setProofId("");
    setTiming("");
    setManualText("");
    setManuallyEdited(false);
    setUsedInterest(null);
    setPickerKey((current) => current + 1);
  }

  function handleExcerptGoal(nextGoal: string) {
    setGoal(nextGoal);
    setManualText("");
    setManuallyEdited(false);
    goalRef.current?.focus();
  }

  function handleUse() {
    if (!composed) return;
    trackEvent("commission_brief_used", { interest: composed.interest });
    onUseBrief(previewText, composed.interest);
    setUsedInterest(composed.interest);
  }

  const usedTopicLabel = usedInterest
    ? (portfolioExampleFor(usedInterest)?.projectName ?? "General enquiry")
    : null;

  return (
    <div>
      <div className="plastic-letter__field">
        <label htmlFor="commission-goal" className="plastic-letter__label">
          What are you making
        </label>
        <textarea
          ref={goalRef}
          id="commission-goal"
          name="commission-goal"
          rows={3}
          required
          placeholder="Say what you are making and why it matters."
          className="plastic-letter__input plastic-letter__input--area"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
        />
        <CommissionExcerpts
          key={pickerKey}
          goal={goal}
          proofId={proofId}
          timing={timing}
          previewEdited={manuallyEdited}
          onApplyGoal={handleExcerptGoal}
        />
      </div>

      <div className="plastic-letter__field">
        <label htmlFor="commission-proof" className="plastic-letter__label">
          Closest proof you looked at
        </label>
        <select
          id="commission-proof"
          name="commission-proof"
          className="plastic-letter__input"
          value={proofId}
          onChange={(e) => setProofId(e.target.value)}
        >
          <option value="">None / general</option>
          {PORTFOLIO_EXAMPLES.map((example) => (
            <option key={example.projectId} value={example.projectId}>
              {example.projectName} — {example.action}
            </option>
          ))}
        </select>
      </div>

      <div className="plastic-letter__field">
        <label htmlFor="commission-timing" className="plastic-letter__label">
          Timing on your side
        </label>
        <input
          id="commission-timing"
          name="commission-timing"
          type="text"
          placeholder="In your own words, if you like"
          className="plastic-letter__input"
          value={timing}
          onChange={(e) => setTiming(e.target.value)}
        />
      </div>

      <div className="plastic-letter__field">
        <label htmlFor="commission-preview" className="plastic-letter__label">
          Your letter, drafted from your words
        </label>
        <textarea
          id="commission-preview"
          name="commission-preview"
          rows={6}
          className="plastic-letter__input plastic-letter__input--area"
          value={previewText}
          onChange={(e) => handlePreviewChange(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={!composed}
          onClick={handleUse}
          className={cn(
            "plastic-facts__link inline-flex min-h-11 cursor-pointer items-center font-mono text-small text-foreground",
            !composed && "cursor-not-allowed opacity-60",
          )}
        >
          Use this in my letter
        </button>
        <button
          type="button"
          onClick={handleStartOver}
          className="plastic-facts__link inline-flex min-h-11 cursor-pointer items-center font-mono text-small text-foreground/75"
        >
          Start over
        </button>
      </div>

      {usedInterest && (
        <p role="status" aria-live="polite" className="plastic-letter__hint">
          Your letter now starts with this — edit it freely before sending.
          {usedTopicLabel ? ` Topic: ${usedTopicLabel}.` : ""}
        </p>
      )}
    </div>
  );
}
