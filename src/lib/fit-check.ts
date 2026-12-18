import { HOME_PROJECTS, liveUrlFor, type HomeProject } from "./home-projects";
import {
  PORTFOLIO_EXAMPLES,
  portfolioExampleFor,
  type PortfolioExampleId,
} from "./portfolio-examples";

export interface FitAnswers {
  readonly need: string;
  readonly material: string;
  readonly readiness: string;
}

export interface FitQuestionOption {
  readonly value: string;
  readonly label: string;
}

export interface FitQuestion {
  readonly id: keyof FitAnswers;
  readonly prompt: string;
  readonly options: readonly FitQuestionOption[];
}

export interface FitRecommendation {
  readonly projectId: PortfolioExampleId;
  readonly projectName: string;
  readonly action: string;
  readonly exampleHref: string;
  readonly caseHref: string;
  readonly liveHref: string | null;
  readonly contactHref: string;
  readonly category: string;
  readonly status: string;
  readonly description: string;
}

export const FIT_CHECK_QUESTIONS: readonly FitQuestion[] = [
  {
    id: "need",
    prompt: "What do you need the proof to help with?",
    options: [
      { value: "capture-plan", label: "Capture something now and give it a day" },
      { value: "play-decide", label: "Play and make a decision" },
      { value: "publish-scan", label: "Publish something people can scan" },
      { value: "measure-service", label: "Measure a public service" },
      { value: "build-pieces", label: "Build from pieces with provenance" },
    ],
  },
  {
    id: "material",
    prompt: "Which material is closest to the work?",
    options: [
      { value: "board", label: "A board position that changes under a rule" },
      { value: "cards", label: "A card hand that constrains the next move" },
      { value: "information", label: "Saved or observed information" },
      { value: "surface", label: "A published or reusable surface" },
    ],
  },
  {
    id: "readiness",
    prompt: "How finished should the proof be?",
    options: [
      { value: "live", label: "Open to a stranger today" },
      { value: "building", label: "In development, honestly marked" },
      { value: "prototype", label: "A prototype with its provenance" },
    ],
  },
];

const NEED_CUES: Record<string, readonly string[]> = {
  "capture-plan": ["capture", "planner", "save", "readable", "day"],
  "play-decide": ["games", "game", "play"],
  "publish-scan": ["qr", "machine-readable", "visual", "brand", "marketing"],
  "measure-service": [
    "civic",
    "measuring",
    "service",
    "cancellations",
    "delays",
    "routes",
    "feeds",
  ],
  "build-pieces": [
    "component",
    "library",
    "source",
    "rebuilt",
    "provenance",
    "design tools",
  ],
};

const MATERIAL_CUES: Record<string, readonly string[]> = {
  board: ["strategy", "piece", "vanishes", "disappearing-move", "oldest"],
  cards: ["card", "guest-first", "hand", "account"],
  information: [
    "save",
    "library",
    "planner",
    "readable",
    "day",
    "measuring",
    "feeds",
    "cancellations",
    "delays",
    "routes",
  ],
  surface: [
    "qr",
    "machine-readable",
    "visual",
    "brand",
    "component",
    "source",
    "provenance",
  ],
};

const READINESS_CUES: Record<string, readonly string[]> = {
  live: ["beta"],
  building: ["in development"],
  prototype: ["prototype", "provenance"],
};

function normalise(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function hasCue(signals: string, cue: string): boolean {
  return ` ${signals} `.includes(` ${normalise(cue)} `);
}

function hasAnyCue(signals: string, cues: readonly string[] | undefined): boolean {
  return cues?.some((cue) => hasCue(signals, cue)) ?? false;
}

function projectSignals(project: HomeProject): string {
  return normalise(`${project.category} ${project.description} ${project.status}`);
}

function scoreProject(project: HomeProject, answers: FitAnswers): number {
  const signals = projectSignals(project);
  return (
    (hasAnyCue(signals, NEED_CUES[answers.need]) ? 4 : 0) +
    (hasAnyCue(signals, MATERIAL_CUES[answers.material]) ? 2 : 0) +
    (hasAnyCue(signals, READINESS_CUES[answers.readiness]) ? 1 : 0)
  );
}

function firstCatalogueFallback(): HomeProject {
  const project = HOME_PROJECTS.find((entry) => portfolioExampleFor(entry.id));
  if (!project) {
    throw new Error("fit-check: no advertised catalogue product has an example");
  }
  return project;
}

export function recommendFit(answers: FitAnswers): FitRecommendation {
  let best: { project: HomeProject; score: number } | null = null;
  for (const project of HOME_PROJECTS) {
    if (!portfolioExampleFor(project.id)) continue;
    const score = scoreProject(project, answers);
    if (score > 0 && (!best || score > best.score)) {
      best = { project, score };
    }
  }

  const project = best?.project ?? firstCatalogueFallback();
  const example = portfolioExampleFor(project.id);
  if (!example || !PORTFOLIO_EXAMPLES.includes(example)) {
    throw new Error(`fit-check: ${project.id} has no portfolio example`);
  }

  return {
    projectId: example.projectId,
    projectName: project.name,
    action: example.action,
    exampleHref: example.href,
    caseHref: project.href,
    liveHref: project.live ? liveUrlFor(project.id) : null,
    contactHref: `/#contact?interest=${project.id}`,
    category: project.category,
    status: project.status,
    description: project.description,
  };
}
