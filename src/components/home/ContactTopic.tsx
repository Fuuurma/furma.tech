"use client";

import { useId } from "react";

import type {
  ContactInterest,
  ContactInterestField,
} from "@/lib/contact-link";
import { HOME_PROJECTS } from "@/lib/home-projects";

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
      label: "anything",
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
  onInterestChange,
}: {
  value: string;
  locked: boolean;
  interestField: ContactInterestField;
  onInterestChange: (interest: ContactInterest) => void;
}): boolean {
  if (locked) return false;
  const parsed = interestField.safeParse(value);
  if (!parsed.success || parsed.data === undefined) return false;
  onInterestChange(parsed.data);
  return true;
}

export function ContactTopic({
  interest,
  locked,
  interestField,
  onInterestChange,
}: {
  interest: ContactInterest;
  locked: boolean;
  interestField: ContactInterestField;
  onInterestChange: (interest: ContactInterest) => void;
}) {
  const group = useId();
  return (
    <fieldset className="letter__topics" disabled={locked}>
      <legend className="sr-only">What is it about?</legend>
      <span aria-hidden="true">It’s about</span>
      {contactTopicChoices(interest).map((choice) => (
        <label key={choice.value} className="letter__topic">
          <input
            type="radio"
            name={group}
            value={choice.value}
            checked={choice.current}
            onChange={() =>
              chooseContactTopic({
                value: choice.value,
                locked,
                interestField,
                onInterestChange,
              })
            }
            className="sr-only"
          />
          <span>{choice.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
