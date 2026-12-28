export type Lab = "openai" | "google" | "anthropic";
export type BoardRow = readonly [model: string, lab: Lab, value: string, bar: number];

export const CAPTURED_ON = "28 December 2026";

export const BOARDS: readonly {
  id: string;
  label: string;
  measure: string;
  rows: readonly BoardRow[];
}[] = [
  {
    id: "overall",
    label: "Overall",
    measure: "Benxer Index, out of 100",
    rows: [
      ["GPT-6.3 Astra", "openai", "85.7", 85.65],
      ["Gemini 4 Neon", "google", "85.4", 85.44],
      ["Gemini 4 Carbon", "google", "82.9", 82.92],
      ["Claude Fable 5.2", "anthropic", "80.7", 80.73],
      ["Claude Opus 5.6", "anthropic", "78.0", 78.03],
      ["GPT-6 Astra", "openai", "77.0", 76.98],
    ],
  },
  {
    id: "coding",
    label: "Coding",
    measure: "Coding score, out of 100",
    rows: [
      ["Claude Fable 5.2", "anthropic", "77.5", 77.49],
      ["GPT-6.3 Astra", "openai", "75.9", 75.92],
      ["Claude Opus 5.6", "anthropic", "73.8", 73.84],
      ["Claude Opus 5.5", "anthropic", "73.4", 73.36],
      ["GPT-6.2 Astra", "openai", "72.7", 72.67],
      ["Gemini 4 Neon", "google", "72.2", 72.17],
    ],
  },
  {
    id: "agents",
    label: "Agents",
    measure: "Agents score, out of 100",
    rows: [
      ["Gemini 4 Neon", "google", "87.9", 87.85],
      ["Gemini 4 Carbon", "google", "84.9", 84.89],
      ["Gemini 4 Hydrogen", "google", "80.1", 80.13],
      ["GPT-6.2 Astra", "openai", "79.7", 79.67],
      ["GPT-6 Astra", "openai", "77.6", 77.61],
      ["Gemini 4 Argon", "google", "77.3", 77.3],
    ],
  },
  {
    id: "cost",
    label: "Low cost",
    measure: "Cost per task, shorter is better",
    rows: [
      ["GPT-6.2 Sol", "openai", "$0.52", 7.32],
      ["GPT-6.1 Sol", "openai", "$0.58", 8.15],
      ["Gemini 4 Helium", "google", "$0.73", 10.28],
      ["GPT-6 Sol", "openai", "$0.97", 13.53],
      ["Claude Sonnet 5.6", "anthropic", "$1.17", 16.39],
      ["Gemini 4 Hydrogen", "google", "$1.45", 20.31],
    ],
  },
  {
    id: "time",
    label: "Speed",
    measure: "Time per task, shorter is better",
    rows: [
      ["Gemini 4 Helium", "google", "7 min", 28.56],
      ["Claude Sonnet 5.6", "anthropic", "9 min", 36.37],
      ["GPT-6 Sol", "openai", "9 min", 38.01],
      ["GPT-6.2 Sol", "openai", "10 min", 42.88],
      ["Claude Opus 5.6", "anthropic", "11 min", 43.49],
      ["Gemini 4 Hydrogen", "google", "11 min", 44.86],
    ],
  },
];
