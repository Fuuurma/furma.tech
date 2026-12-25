import { HOME_PROJECTS } from "./home-projects";

export type NotFoundSuggestion = {
  id: string;
  label: string;
  detail: string;
  href: string;
  kind: "product" | "route";
  live?: string;
};

type Candidate = NotFoundSuggestion & {
  tokens: string[];
  order: number;
};

const CORE_ROUTES: Array<{
  id: string;
  label: string;
  detail: string;
  href: string;
  tokens: string;
}> = [
  {
    id: "route-portfolio",
    label: "Portfolio",
    detail: "All current studio work",
    href: "/portfolio",
    tokens: "portfolio work projects studio",
  },
  {
    id: "route-showcase",
    label: "Showcase",
    detail: "Selected work on display",
    href: "/showcase",
    tokens: "showcase show case work demos",
  },
  {
    id: "route-privacy",
    label: "Privacy",
    detail: "How the site handles data",
    href: "/privacy",
    tokens: "privacy policy data legal",
  },
  {
    id: "route-contact",
    label: "Contact",
    detail: "Start a conversation",
    href: "/#contact",
    tokens: "contact email message hello hire",
  },
];

const GENERIC_PRODUCT_TOKENS = new Set(["portfolio"]);

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

function tokenMatches(query: string, candidate: string): boolean {
  if (query === candidate) return true;
  if (query.length >= 4 && candidate.length >= 4) {
    if (candidate.includes(query) || query.includes(candidate)) return true;
  }
  if (query.length >= 3 && candidate.length >= 3) {
    if (candidate.startsWith(query) || query.startsWith(candidate)) return true;
  }
  return false;
}

function scoreCandidate(
  queryTokens: string[],
  candidateTokens: string[],
  kind: "product" | "route",
): number {
  let score = 0;
  for (const query of queryTokens) {
    if (kind === "product" && GENERIC_PRODUCT_TOKENS.has(query)) continue;
    let matched = false;
    for (const candidate of candidateTokens) {
      if (tokenMatches(query, candidate)) {
        matched = true;
        break;
      }
    }
    if (matched) score += 1;
  }
  return score;
}

function buildCandidates(): Candidate[] {
  const productCandidates: Candidate[] = HOME_PROJECTS.map((project, index) => ({
    id: project.id,
    label: project.name,
    detail: project.category,
    href: project.href,
    kind: "product" as const,
    live: project.live,
    tokens: tokenize(
      `${project.id} ${project.name} ${project.category} ${project.href}`,
    ),
    order: index,
  }));

  const routeCandidates: Candidate[] = CORE_ROUTES.map((route, index) => ({
    id: route.id,
    label: route.label,
    detail: route.detail,
    href: route.href,
    kind: "route" as const,
    tokens: tokenize(`${route.label} ${route.href} ${route.tokens}`),
    order: HOME_PROJECTS.length + index,
  }));

  return [...productCandidates, ...routeCandidates];
}

const CANDIDATES = buildCandidates();

export function suggestRoutesForPath(
  pathname: string,
  max = 3,
): NotFoundSuggestion[] {
  const queryTokens = tokenize(pathname);
  if (queryTokens.length === 0) return [];

  const isRoot =
    queryTokens.length === 0 ||
    (queryTokens.length === 1 && queryTokens[0] === "");
  if (isRoot) return [];

  const scored = CANDIDATES.map((candidate) => ({
    candidate,
    score: scoreCandidate(queryTokens, candidate.tokens, candidate.kind),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.candidate.order - b.candidate.order;
    });

  return scored.slice(0, max).map(({ candidate }) => {
    const suggestion: NotFoundSuggestion = {
      id: candidate.id,
      label: candidate.label,
      detail: candidate.detail,
      href: candidate.href,
      kind: candidate.kind,
    };
    if (candidate.live) {
      suggestion.live = candidate.live;
    }
    return suggestion;
  });
}
