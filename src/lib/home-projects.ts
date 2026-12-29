/** Editorial layout variant for landing project slides */
export type HomeProjectLayout =
  | "editorial-right"
  | "editorial-left"
  | "visual-heavy"
  | "stacked";

export interface ProjectLatestChange {
  date: string;
  label: string;
  proof: string;
}

export interface HomeProject {
  id: string;
  name: string;
  category: string;
  description: string;
  status: string;
  href: string;
  layout: HomeProjectLayout;
  /** Set only when the project is reachable by a stranger today. */
  live?: string;
  latestChange?: ProjectLatestChange;
}

/**
 * What the studio shows. This is the honest list, not the whole history: the
 * home tour, the portfolio index, the footers and the sitemap all read from
 * here, so a project that is paused or still a roadmap line does not advertise
 * itself as current work.
 *
 * Furma's 2026-12-24 call: keep the nine products that are real today — two
 * in public beta, six being built, one prototype — and stop carrying paused
 * ideas as products.
 */
export const HOME_PROJECTS: HomeProject[] = [
  {
    id: "tic-tac-toe",
    name: "Tic-Tac-Toe",
    category: "Games",
    description:
      "Strategy game with a 3-piece rule: your oldest piece vanishes when you place a 4th — a disappearing-move mechanic that changes everything.",
    status: "Beta",
    href: "/portfolio/tic-tac-toe-disappear",
    layout: "visual-heavy",
    live: "https://tic-tac-toe-1ou.pages.dev",
    latestChange: {
      date: "2026-12-26",
      label: "Board renders before scripts",
      proof: "https://github.com/Fuuurma/tic-tac-toe/commit/c29be2f825ab55278f616d0a2369a20645992cbb",
    },
  },
  {
    id: "gambit-deck",
    name: "Gambit Deck",
    category: "Games",
    description:
      "Guest-first card game you can take a turn in without an account — open the deck, play a hand, leave when you like.",
    status: "Beta",
    href: "/portfolio/gambit-deck",
    layout: "editorial-right",
    live: "https://gambit-deck.pages.dev",
  },
  {
    id: "burned",
    name: "Burned",
    category: "AI Tools",
    description:
      "See your whole year with AI in one place. Burned reads the logs of the AI tools on your own computer and turns them into a story, a card and a short reel. Nothing is uploaded.",
    status: "In Development",
    href: "/portfolio/burned",
    layout: "editorial-left",
  },
  {
    id: "benxer",
    name: "Benxer",
    category: "AI Tools",
    description:
      "Which AI model is best for what you do? One index built from published benchmark results, with every source shown, that you can reweigh around what matters to you.",
    status: "In Development",
    href: "/portfolio/benxer",
    layout: "visual-heavy",
  },
  {
    id: "triail",
    name: "Triail",
    category: "AI Evaluation",
    description:
      "Find out which AI gets your questions right. Write a question that matters in your work, test the setups you already use, and grade the answers side by side.",
    status: "In Development",
    href: "/portfolio/triail",
    layout: "editorial-left",
  },
  {
    id: "qart",
    name: "QArt",
    category: "Marketing",
    description:
      "QR codes drawn into a picture and scanned in the browser before you download them, so the art never costs you the scan. Links you can change after print are being built.",
    status: "In Development",
    href: "/portfolio/qart",
    layout: "stacked",
    live: "https://qart.sergiformatjer1999.workers.dev",
  },
  {
    id: "bloxs",
    name: "Bloxs",
    category: "Design Tools",
    description:
      "A React component library you copy into your project and own, including the parts agent interfaces need: prompts, approvals, traces and review.",
    status: "Prototype",
    href: "/portfolio/bloxs",
    layout: "editorial-right",
  },
  {
    id: "linkup",
    name: "LinkUp",
    category: "Social",
    description:
      "Talk to a stranger or a small group by text, voice or video without a public profile. Temporary names, consent before any camera or microphone, and an easy way out.",
    status: "In Development",
    href: "/portfolio/linkup",
    layout: "visual-heavy",
  },
  {
    id: "putarenfe",
    name: "Puta Renfe",
    category: "Civic Tech",
    description:
      "How late Renfe trains really run, measured from official data: delays, cancellations, public money and safety, each figure with its source.",
    status: "In Development",
    href: "/portfolio/putarenfe",
    layout: "stacked",
    live: "https://puta-renfe.sergiformatjer1999.workers.dev",
  },
];

/**
 * Pages that stay reachable but are no longer advertised: paused, retired, or
 * still a roadmap line. They keep their routes for anyone holding a link; the
 * lists, the footers and the sitemap read `HOME_PROJECTS` and leave them out.
 */
export const ARCHIVED_PROJECTS: HomeProject[] = [
  {
    id: "pond",
    name: "Pond",
    category: "Productivity",
    description:
      "Capture-first library and planner built around one loop: save it now, keep it readable, and give it a day when the time comes.",
    status: "Paused",
    href: "/portfolio/pond",
    layout: "editorial-left",
  },
  {
    id: "aitlas",
    name: "Aitlas",
    category: "AI Infrastructure",
    description:
      "Sovereign AI ecosystem — Nova workspace, Nexus runtime, and an agents marketplace for teams building with MCP.",
    status: "In Development",
    href: "/portfolio/aitlas",
    layout: "visual-heavy",
  },
  {
    id: "restauramanager",
    name: "restauManager",
    category: "Hospitality SaaS",
    description:
      "Restaurant operations with real-time tables, TheFork integration, and a kitchen display built for busy service.",
    status: "In Development",
    href: "/portfolio/restauramanager",
    layout: "editorial-left",
  },
  {
    id: "guidetours",
    name: "GuideTours",
    category: "Tourism",
    description:
      "Tour operator platform with live GPS routes, multi-language guides, and Viator / GetYourGuide sync.",
    status: "Paused",
    href: "/portfolio/guidetours",
    layout: "editorial-right",
  },
  {
    id: "financehub",
    name: "FinanceHub",
    category: "Finance",
    description:
      "Portfolio monitoring and market data with real-time alerts across crypto, equities, and custom assets.",
    status: "Paused",
    href: "/portfolio/financehub",
    layout: "editorial-right",
  },
  {
    id: "pickstracker",
    name: "PicksTracker",
    category: "Sports",
    description:
      "Sports prediction market with social leaderboards, community voting, and win-rate tracking.",
    status: "Roadmap",
    href: "/portfolio/pickstracker",
    layout: "editorial-left",
  },
  {
    id: "onetomany",
    name: "OneToMany",
    category: "Productivity",
    description:
      "Goal-setting and habit tracking with community validation and evidence-based accountability.",
    status: "Paused",
    href: "/portfolio/onetomany",
    layout: "stacked",
  },
  {
    id: "opengovern",
    name: "OpenGovern",
    category: "Civic Tech",
    description:
      "Direct democracy tooling for municipalities — citizen proposals, transparent voting, open governance.",
    status: "Paused",
    href: "/portfolio/opengovern",
    layout: "editorial-right",
  },
];

/** Every project that still has a page, advertised or not. */
export const ALL_PROJECTS: HomeProject[] = [
  ...HOME_PROJECTS,
  ...ARCHIVED_PROJECTS,
];

const ADVERTISED_STATUSES = new Set(["Beta", "In Development", "Prototype"]);

function isParseableHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

function isParseableUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export function validateHomeProjects(projects: readonly HomeProject[]): string[] {
  const issues: string[] = [];
  const seenIds = new Set<string>();
  for (const project of projects) {
    if (seenIds.has(project.id)) {
      issues.push(`duplicate id: ${project.id}`);
    }
    seenIds.add(project.id);
    if (!project.href.startsWith("/portfolio/")) {
      issues.push(`advertised href not starting with /portfolio/: ${project.id}`);
    }
    if (!ADVERTISED_STATUSES.has(project.status)) {
      issues.push(`status outside the advertised vocabulary: ${project.id} (${project.status})`);
    }
    if (project.live !== undefined && !isParseableHttpsUrl(project.live)) {
      issues.push(`live present but not a parseable https URL: ${project.id}`);
    }
    if (
      project.latestChange !== undefined &&
      !isParseableUrl(project.latestChange.proof)
    ) {
      issues.push(`latestChange proof not a parseable URL: ${project.id}`);
    }
  }
  return issues;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isInternalTaskLink(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  if (host === "linear.app" || host.endsWith(".linear.app")) return true;
  if (host.endsWith(".atlassian.net")) return true;
  if (host === "github.com" || host === "www.github.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[2] === "issues" || parts[2] === "pull") return true;
  }
  return false;
}

function ipv4Octets(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    octets.push(octet);
  }
  return octets;
}

function isPrivateIPv4(host: string): boolean {
  const octets = ipv4Octets(host);
  if (!octets) return false;
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isLocalIPv6(host: string): boolean {
  if (!host.startsWith("[")) return false;
  const address = host.slice(1, -1);
  return (
    address === "::1" ||
    address.startsWith("fc") ||
    address.startsWith("fd") ||
    /^fe[89ab]/.test(address)
  );
}

function isPublicProofLink(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    isPrivateIPv4(host) ||
    isLocalIPv6(host)
  ) {
    return false;
  }
  return !isInternalTaskLink(url);
}

function resolveLatestChange(
  change: ProjectLatestChange | undefined,
): ProjectLatestChange | null {
  if (!change) return null;
  const date = change.date.trim();
  const label = change.label.trim();
  const proof = change.proof.trim();
  if (!date || !label || !proof) return null;
  if (!isIsoCalendarDate(date)) return null;
  if (!isPublicProofLink(proof)) return null;
  return { date, label, proof };
}

function proofKey(proof: string): string {
  return new URL(proof).href;
}

export function latestChangeByProjectId(
  projects: readonly HomeProject[],
  archivedIds: ReadonlySet<string> = new Set(
    ARCHIVED_PROJECTS.map((project) => project.id),
  ),
): ReadonlyMap<string, ProjectLatestChange> {
  const resolved = new Map<string, ProjectLatestChange>();
  const seenProofs = new Set<string>();
  for (const project of projects) {
    if (archivedIds.has(project.id)) continue;
    const change = resolveLatestChange(project.latestChange);
    if (!change) continue;
    const key = proofKey(change.proof);
    if (seenProofs.has(key)) continue;
    seenProofs.add(key);
    resolved.set(project.id, change);
  }
  return resolved;
}

export function liveUrlFor(id: string): string {
  const live = HOME_PROJECTS.find((p) => p.id === id)?.live;
  if (!live) {
    throw new Error(`liveUrlFor: project "${id}" has no live URL`);
  }
  return live;
}
