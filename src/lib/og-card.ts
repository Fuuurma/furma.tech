export type OgCardKind = "studio" | "product" | "aitlas";

export interface OgCard {
  kind: OgCardKind;
  label: string;
  category: string;
  title: string;
  subtitle: string;
}

interface OgCardEntry {
  title: string;
  subtitle: string;
  variant: "product" | "aitlas";
  category: string;
}

const CARDS: readonly OgCardEntry[] = [
  { title: "Tic-Tac-Toe", subtitle: "Disappear", variant: "product", category: "GAMES" },
  { title: "restauManager", subtitle: "Restaurant Management", variant: "product", category: "HOSPITALITY SAAS" },
  { title: "QArt", subtitle: "AI QR Code Generator", variant: "product", category: "MARKETING" },
  { title: "Renfe", subtitle: "Measured, not complained about", variant: "product", category: "CIVIC TECH" },
  { title: "Pond", subtitle: "Capture, then plan", variant: "product", category: "PRODUCTIVITY" },
  { title: "PicksTracker", subtitle: "Sports Predictions", variant: "product", category: "SPORTS" },
  { title: "OpenGovern", subtitle: "Direct Democracy", variant: "product", category: "CIVIC TECH" },
  { title: "OneToMany", subtitle: "Goal Tracking", variant: "product", category: "PRODUCTIVITY" },
  { title: "LinkUp", subtitle: "Professional Network", variant: "product", category: "SOCIAL" },
  { title: "FinanceHub", subtitle: "Market Data", variant: "product", category: "FINANCE" },
  { title: "GuideTours", subtitle: "Tour Operator Platform", variant: "product", category: "TOURISM" },
  { title: "Gambit Deck", subtitle: "Chess, with cards", variant: "product", category: "GAMES" },
  { title: "Bloxs", subtitle: "A studied component library", variant: "product", category: "DESIGN TOOLS" },
  { title: "Aitlas", subtitle: "AI agent platform", variant: "aitlas", category: "AI INFRASTRUCTURE" },
  { title: "Nova", subtitle: "AI Workspace", variant: "aitlas", category: "AI INFRASTRUCTURE" },
  { title: "Nexus", subtitle: "Durable Agent Runtime", variant: "aitlas", category: "AI INFRASTRUCTURE" },
  { title: "Agents Store", subtitle: "AI Agent Marketplace", variant: "aitlas", category: "AI INFRASTRUCTURE" },
];

const STUDIO_CARD: OgCard = {
  kind: "studio",
  label: "BOOTSTRAPPED",
  category: "DIGITAL STUDIO",
  title: "Build software that works.",
  subtitle:
    "Bootstrapped digital studio building games, tools, and civic tech. Estonian OÜ operating globally.",
};

export function resolveOgCard(searchParams: URLSearchParams): OgCard {
  const title = searchParams.get("title");
  const subtitle = searchParams.get("subtitle");
  const variant = searchParams.get("variant");

  const hit = CARDS.find(
    (card) => card.title === title && card.subtitle === subtitle && card.variant === variant,
  );
  if (!hit) return STUDIO_CARD;

  return {
    kind: hit.variant,
    label: hit.variant.toUpperCase(),
    category: hit.category,
    title: hit.title,
    subtitle: hit.subtitle,
  };
}
