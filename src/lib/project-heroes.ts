import type { ComponentType } from "react";

export type ProjectHeroVisual = ComponentType<{ className?: string }>;

export const PROJECT_HERO_MAP: Record<string, ProjectHeroVisual> = {};
