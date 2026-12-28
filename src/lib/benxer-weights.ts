export type BenxerArea = "coding" | "reasoning" | "cost";

export type BenxerWeights = Readonly<Record<BenxerArea, number>>;

export interface BenxerModel {
  readonly id: string;
  readonly name: string;
  readonly scores: Readonly<Record<BenxerArea, number>>;
}

export interface BenxerRank {
  readonly id: string;
  readonly name: string;
  readonly score: number;
}

export const BENXER_MAX_WEIGHT = 4;

export const BENXER_AREAS: readonly { id: BenxerArea; label: string }[] = [
  { id: "coding", label: "Coding" },
  { id: "reasoning", label: "Reasoning" },
  { id: "cost", label: "Low cost" },
];

export const BENXER_START_WEIGHTS: BenxerWeights = {
  coding: 2,
  reasoning: 2,
  cost: 0,
};

export const BENXER_MODELS: readonly BenxerModel[] = [
  { id: "a", name: "Model A", scores: { coding: 82, reasoning: 74, cost: 20 } },
  { id: "b", name: "Model B", scores: { coding: 66, reasoning: 84, cost: 45 } },
  { id: "c", name: "Model C", scores: { coding: 58, reasoning: 55, cost: 90 } },
];

export function rankBenxerModels(
  weights: BenxerWeights,
  models: readonly BenxerModel[] = BENXER_MODELS,
): readonly BenxerRank[] {
  const total = BENXER_AREAS.reduce((sum, area) => sum + weights[area.id], 0);
  if (total <= 0) return [];
  return models
    .map((model) => ({
      id: model.id,
      name: model.name,
      score:
        BENXER_AREAS.reduce(
          (sum, area) => sum + model.scores[area.id] * weights[area.id],
          0,
        ) / total,
    }))
    .sort((first, second) => second.score - first.score);
}
