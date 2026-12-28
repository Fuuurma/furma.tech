import type { ComponentType } from "react";
import { BloxsHero } from "@/components/heroes/BloxsHero";
import { PondHero } from "@/components/heroes/PondHero";
import { QArtHero } from "@/components/heroes/QArtHero";
import { RenfeHero } from "@/components/heroes/RenfeHero";

export type ProjectHeroVisual = ComponentType<{ className?: string }>;

export const PROJECT_HERO_MAP: Record<string, ProjectHeroVisual> = {
  pond: PondHero,
  qart: QArtHero,
  bloxs: BloxsHero,
  putarenfe: RenfeHero,
};
