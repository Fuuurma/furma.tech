/**
 * v2 — "The Workshop" project data: the advertised HOME_PROJECTS
 * catalogue, extended with signature colors, monograms and one-line
 * workshop notes. Parity is pinned by tests/v2-catalogue.test.ts.
 */

export type V2Status = "in-dev" | "beta" | "prototype" | "soon" | "roadmap" | "paused";

export interface V2Project {
  id: string;
  index: string;
  name: string;
  monogram: string;
  category: string;
  note: string;
  status: V2Status;
  statusLabel: string;
  href: string;
  /** Signature color (oklch) — used for swatch, row fill, preview */
  color: string;
  /** Ink color that stays readable on the signature color */
  onColor: string;
}

const V2_STATUS_LABELS: Record<V2Status, string> = {
  "in-dev": "In dev",
  beta: "Beta",
  prototype: "Prototype",
  soon: "Soon",
  roadmap: "Roadmap",
  paused: "Paused",
};

export const V2_PROJECTS: V2Project[] = [
  {
    id: "tic-tac-toe",
    index: "01",
    name: "Tic-Tac-Toe",
    monogram: "TT",
    category: "Games",
    note: "3 pieces per player — your oldest vanishes when you place a 4th. A disappearing-move mechanic that changes everything.",
    status: "beta",
    statusLabel: V2_STATUS_LABELS.beta,
    href: "/portfolio/tic-tac-toe-disappear",
    color: "oklch(0.58 0.2 25)",
    onColor: "oklch(0.97 0.01 90)",
  },
  {
    id: "gambit-deck",
    index: "02",
    name: "Gambit Deck",
    monogram: "GA",
    category: "Games",
    note: "Guest-first card game — open the deck, play a hand, no account required.",
    status: "beta",
    statusLabel: V2_STATUS_LABELS.beta,
    href: "/portfolio/gambit-deck",
    color: "oklch(0.5 0.12 155)",
    onColor: "oklch(0.97 0.01 90)",
  },
  {
    id: "burned",
    index: "03",
    name: "Burned",
    monogram: "BU",
    category: "AI Tools",
    note: "Your year with AI in one place, read from the logs on your own computer. Nothing is uploaded.",
    status: "in-dev",
    statusLabel: V2_STATUS_LABELS["in-dev"],
    href: "/portfolio/burned",
    color: "oklch(0.56 0.2 38)",
    onColor: "oklch(0.97 0.01 90)",
  },
  {
    id: "benxer",
    index: "04",
    name: "Benxer",
    monogram: "BX",
    category: "AI Tools",
    note: "AI models ranked from published benchmark results, with an index you can reweigh around your own work.",
    status: "in-dev",
    statusLabel: V2_STATUS_LABELS["in-dev"],
    href: "/portfolio/benxer",
    color: "oklch(0.52 0.11 235)",
    onColor: "oklch(0.97 0.01 90)",
  },
  {
    id: "triail",
    index: "05",
    name: "Triail",
    monogram: "TR",
    category: "AI Evaluation",
    note: "Write the questions you need answered correctly, test the setups you already use, and grade the answers.",
    status: "in-dev",
    statusLabel: V2_STATUS_LABELS["in-dev"],
    href: "/portfolio/triail",
    color: "oklch(0.68 0.15 65)",
    onColor: "oklch(0.2 0.02 70)",
  },
  {
    id: "qart",
    index: "06",
    name: "QArt",
    monogram: "Q",
    category: "Marketing",
    note: "QR codes drawn into a picture and scanned in the browser before you download them.",
    status: "in-dev",
    statusLabel: V2_STATUS_LABELS["in-dev"],
    href: "/portfolio/qart",
    color: "oklch(0.6 0.17 340)",
    onColor: "oklch(0.97 0.01 90)",
  },
  {
    id: "bloxs",
    index: "07",
    name: "Bloxs",
    monogram: "B",
    category: "Design Tools",
    note: "React components you copy into your project and own, including the parts agent interfaces need.",
    status: "prototype",
    statusLabel: V2_STATUS_LABELS.prototype,
    href: "/portfolio/bloxs",
    color: "oklch(0.72 0.15 80)",
    onColor: "oklch(0.2 0.02 70)",
  },
  {
    id: "linkup",
    index: "08",
    name: "LinkUp",
    monogram: "LU",
    category: "Social",
    note: "Talk to someone new by text, voice or video, with temporary names and consent before any camera.",
    status: "in-dev",
    statusLabel: V2_STATUS_LABELS["in-dev"],
    href: "/portfolio/linkup",
    color: "oklch(0.55 0.13 170)",
    onColor: "oklch(0.97 0.01 90)",
  },
  {
    id: "putarenfe",
    index: "09",
    name: "Puta Renfe",
    monogram: "PR",
    category: "Civic Tech",
    note: "How late Renfe trains really run, measured from official data, each figure with its source.",
    status: "in-dev",
    statusLabel: V2_STATUS_LABELS["in-dev"],
    href: "/portfolio/putarenfe",
    color: "oklch(0.56 0.1 200)",
    onColor: "oklch(0.97 0.01 90)",
  },
];

export const V2_STATS = [
  { value: V2_PROJECTS.length, suffix: "", label: "Products in the workshop" },
  {
    value: V2_PROJECTS.filter((p) => p.status === "in-dev").length,
    suffix: "",
    label: "Actively in development",
  },
  { value: 0, suffix: "%", label: "Venture capital taken" },
  { value: 100, suffix: "%", label: "Independent & bootstrapped" },
] as const;
