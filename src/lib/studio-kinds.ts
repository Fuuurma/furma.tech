export const STUDIO_KINDS = [
  { word: "games", categories: ["Games"] },
  {
    word: "tools",
    categories: ["AI Tools", "AI Evaluation", "Marketing", "Design Tools"],
  },
  { word: "social", categories: ["Social"] },
  { word: "civic tech", categories: ["Civic Tech"] },
] as const satisfies readonly { word: string; categories: readonly string[] }[];
