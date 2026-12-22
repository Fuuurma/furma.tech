"use client";

import { useEffect, useState } from "react";
import {
  FIT_CHECK_QUESTIONS,
  recommendFit,
  type FitAnswers,
  type FitRecommendation,
} from "@/lib/fit-check";
import { FitTryInline } from "@/components/portfolio/FitTryInline";

type FitAnswerState = Partial<Record<keyof FitAnswers, string>>;
type CommissionHandoffModule = typeof import("@/lib/fit-check-commission-handoff");
type FitLinkModule = typeof import("@/lib/fit-check-link");
type CopyState = "idle" | "copied" | "manual";

const OPTION_CLASS =
  "flex min-h-[44px] cursor-pointer items-start gap-3 border-b border-foreground/10 py-3 text-small leading-snug text-foreground/80 transition-colors hover:text-foreground focus-within:text-foreground";

const INPUT_CLASS =
  "mt-1 h-4 w-4 shrink-0 accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const DOOR_CLASS =
  "inline-flex min-h-[44px] items-center gap-2 font-mono text-meta uppercase tracking-[0.12em] text-foreground underline underline-offset-4 transition-colors hover:text-foreground/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const BUTTON_CLASS =
  "inline-flex min-h-[44px] cursor-pointer items-center font-mono text-meta uppercase tracking-[0.14em] text-foreground/75 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50";

const FIELD_CLASS =
  "min-h-[44px] min-w-0 border border-foreground/25 bg-transparent px-3 py-2 font-mono text-small text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

function completeAnswers(answers: FitAnswerState): FitAnswers | null {
  const { need, material, readiness } = answers;
  if (!need || !material || !readiness) return null;
  return { need, material, readiness };
}

export function FitRecommendationPanel({
  recommendation,
  commissionHref,
}: {
  recommendation: FitRecommendation;
  commissionHref?: string | null;
}) {
  return (
    <article className="border-t border-foreground/10 pt-5">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
        <div>
          <p className="plastic-label m-0">Recommended first proof</p>
          <h3 className="m-0 mt-3 font-sans text-body font-medium leading-snug text-foreground">
            {recommendation.projectName}
          </h3>
          <p className="m-0 mt-2 font-mono text-meta uppercase tracking-[0.12em] text-foreground/70">
            {recommendation.category} — {recommendation.status}
          </p>
          <p className="m-0 mt-4 max-w-2xl text-small leading-relaxed text-foreground/80">
            {recommendation.description}
          </p>
          <p className="m-0 mt-3 font-mono text-meta leading-relaxed text-foreground/70">
            Example: {recommendation.action}
          </p>
        </div>
        <nav
          aria-label={`${recommendation.projectName} proof doors`}
          className="border-t border-foreground/10 lg:border-t-0 lg:border-l lg:pl-6"
        >
          <ul className="m-0 flex list-none flex-col items-start p-0">
            <li>
              <a href={recommendation.exampleHref} className={DOOR_CLASS}>
                Open the example <span aria-hidden="true">→</span>
              </a>
            </li>
            <li>
              <a href={recommendation.caseHref} className={DOOR_CLASS}>
                Read the case <span aria-hidden="true">→</span>
              </a>
            </li>
            {recommendation.liveHref ? (
              <li>
                <a
                  href={recommendation.liveHref}
                  target="_blank"
                  rel="noreferrer"
                  className={DOOR_CLASS}
                >
                  Open the live beta <span aria-hidden="true">↗</span>
                </a>
              </li>
            ) : null}
            <li>
              <a href={recommendation.contactHref} className={DOOR_CLASS}>
                Write about {recommendation.projectName}{" "}
                <span aria-hidden="true">→</span>
              </a>
            </li>
            {commissionHref ? (
              <li>
                <a
                  href={commissionHref}
                  className={DOOR_CLASS}
                  onClick={() => {
                    void import("@/lib/track-event").then(({ trackEvent }) => {
                      trackEvent("fit_check_commission_handoff", {
                        proof: recommendation.projectId,
                      });
                    });
                  }}
                >
                  None of these is my job
                </a>
              </li>
            ) : null}
          </ul>
        </nav>
      </div>
      <FitTryInline
        projectId={recommendation.projectId}
        projectName={recommendation.projectName}
      />
    </article>
  );
}

export function FitCheck() {
  const [answers, setAnswers] = useState<FitAnswerState>({});
  const [handoff, setHandoff] = useState<CommissionHandoffModule | null>(null);
  const [link, setLink] = useState<FitLinkModule | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [copyPending, setCopyPending] = useState(false);
  const [shareHref, setShareHref] = useState("");
  const completed = completeAnswers(answers);
  const recommendation = completed ? recommendFit(completed) : null;
  const hasAnswers = Object.keys(answers).length > 0;
  const commissionHref =
    completed && recommendation && handoff
      ? handoff.commissionHandoffHref(
          handoff.commissionHandoffFromAnswers(completed, recommendation),
        )
      : null;

  useEffect(() => {
    let active = true;
    void import("@/lib/fit-check-link").then((module) => {
      if (!active) return;
      const restored = module.decodeFitHash(window.location.hash);
      if (restored) {
        setAnswers((current) =>
          Object.keys(current).length > 0 ? current : restored,
        );
      }
      setLink(() => module);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void import("@/lib/fit-check-commission-handoff").then((module) => {
      if (active) setHandoff(() => module);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!link) return;
    const current = completeAnswers(answers);
    if (!current) return;
    const token = link.encodeFitHash(current);
    if (!token) return;
    const next = link.withFitHash(window.location.hash, token);
    if (next === window.location.hash) return;
    const url = new URL(window.location.href);
    url.hash = next;
    window.history.replaceState(null, "", url);
  }, [link, answers]);

  function choose(questionId: keyof FitAnswers, value: string) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
    setCopyState("idle");
  }

  async function copyRecommendationLink() {
    if (!link) return;
    const current = completeAnswers(answers);
    if (!current) return;
    const href = link.fitShareHref(window.location.href, current);
    if (!href) return;
    setCopyState("idle");
    setShareHref(href);
    const clipboard = navigator.clipboard;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      setCopyState("manual");
      return;
    }
    setCopyPending(true);
    try {
      await clipboard.writeText(href);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    } finally {
      setCopyPending(false);
    }
  }

  function resetAnswers() {
    setAnswers({});
    setCopyState("idle");
    setShareHref("");
    setCopyPending(false);
    if (!link) return;
    const next = link.withFitHash(window.location.hash, null);
    if (next === window.location.hash) return;
    const url = new URL(window.location.href);
    url.hash = next;
    window.history.replaceState(null, "", url);
  }

  return (
    <section
      aria-labelledby="fit-check-title"
      className="relative z-[2] border-b border-foreground/10 bg-background px-6 py-8 text-foreground md:px-12 md:py-10"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="fit-check-title" className="plastic-label m-0">
          Start from your need
        </h2>
        <p className="m-0 font-mono text-label text-foreground/70">
          Three answers point to one first proof.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3 lg:gap-8">
        {FIT_CHECK_QUESTIONS.map((question) => (
          <fieldset key={question.id} className="m-0 min-w-0 border-0 p-0">
            <legend className="font-sans text-small font-medium leading-snug text-foreground">
              {question.prompt}
            </legend>
            <div className="mt-2 border-t border-foreground/10">
              {question.options.map((option) => (
                <label key={option.value} className={OPTION_CLASS}>
                  <input
                    type="radio"
                    name={question.id}
                    value={option.value}
                    checked={answers[question.id] === option.value}
                    onChange={() => choose(question.id, option.value)}
                    className={INPUT_CLASS}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        {recommendation ? (
          <button
            type="button"
            onClick={() => void copyRecommendationLink()}
            disabled={copyPending}
            className={BUTTON_CLASS}
          >
            {copyPending ? "Copying…" : "Copy recommendation link"}
          </button>
        ) : null}
        {hasAnswers ? (
          <button type="button" onClick={resetAnswers} className={DOOR_CLASS}>
            Reset answers
          </button>
        ) : null}
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {copyState === "copied" ? "Link copied." : null}
          {copyState === "manual" ? "Copy failed. Select the link below." : null}
        </p>
      </div>
      {copyState === "manual" && shareHref ? (
        <input
          readOnly
          value={shareHref}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Copy the recommendation link from here"
          className={`${FIELD_CLASS} mt-3 w-full`}
        />
      ) : null}

      <div aria-live="polite" className="mt-7">
        {recommendation ? (
          <FitRecommendationPanel
            recommendation={recommendation}
            commissionHref={commissionHref}
          />
        ) : (
          <p className="m-0 border-t border-foreground/10 pt-4 font-mono text-meta leading-relaxed text-foreground/70">
            Answer all three questions and the first proof to open appears here.
          </p>
        )}
      </div>
    </section>
  );
}
