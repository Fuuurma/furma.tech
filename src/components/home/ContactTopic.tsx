"use client";

import { useCallback, useId, useRef, useState, type ReactNode } from "react";

import type {
  ContactInterest,
  ContactInterestField,
} from "@/lib/contact-link";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { cn } from "@/lib/utils";

export interface ContactTopicChoice {
  value: string;
  label: string;
  current: boolean;
}

export function contactTopicChoices(
  interest: ContactInterest,
): ContactTopicChoice[] {
  return [
    {
      value: "all",
      label: "General enquiry",
      current: interest === "all",
    },
    ...HOME_PROJECTS.map((project) => ({
      value: project.id,
      label: project.name,
      current: project.id === interest,
    })),
  ];
}

export function chooseContactTopic({
  value,
  locked,
  interestField,
  close,
  onInterestChange,
}: {
  value: string;
  locked: boolean;
  interestField: ContactInterestField;
  close: () => void;
  onInterestChange: (interest: ContactInterest) => void;
}): boolean {
  if (locked) return false;
  const parsed = interestField.safeParse(value);
  if (!parsed.success || parsed.data === undefined) return false;
  onInterestChange(parsed.data);
  close();
  return true;
}

export function ContactTopic({
  interest,
  locked,
  interestField,
  onInterestChange,
  prefix,
}: {
  interest: ContactInterest;
  locked: boolean;
  interestField: ContactInterestField;
  onInterestChange: (interest: ContactInterest) => void;
  prefix?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const panelId = `${id}-choices`;
  const choices = contactTopicChoices(interest);
  const current = choices.find((choice) => choice.current) ?? choices[0];

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  return (
    <div
      className="mb-4 max-w-full"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={locked}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "plastic-facts__link inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 bg-transparent p-0 pb-1 text-left font-mono text-small text-foreground/75 transition-colors",
          "hover:text-foreground focus-visible:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        {prefix ? <span>{prefix}</span> : null}
        <span className="text-foreground">{current.label}</span>
        <span aria-hidden className="text-foreground/60">
          {open ? "−" : "+"}
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Choose what this letter is about"
          className="mt-1 max-h-56 max-w-md overflow-y-auto border-y border-foreground/15"
        >
          {choices.map((choice) => (
            <button
              key={choice.value}
              type="button"
              disabled={locked}
              aria-current={choice.current ? "true" : undefined}
              onClick={() =>
                chooseContactTopic({
                  value: choice.value,
                  locked,
                  interestField,
                  close,
                  onInterestChange,
                })
              }
              className={cn(
                "flex min-h-11 w-full cursor-pointer items-center justify-between gap-5 border-b border-foreground/10 px-0 py-2 text-left font-mono text-small text-foreground/70 transition-colors last:border-b-0",
                "hover:text-foreground focus-visible:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-60",
                choice.current && "text-foreground",
              )}
            >
              <span>{choice.label}</span>
              {choice.current && (
                <span
                  aria-hidden="true"
                  className="font-mono text-meta uppercase tracking-[0.14em] text-foreground/60"
                >
                  current
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
