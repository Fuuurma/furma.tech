import type { ComponentType } from "react";
import { BloxsHero } from "@/components/heroes/BloxsHero";
import { GambitDeckHero } from "@/components/heroes/GambitDeckHero";
import { PondHero } from "@/components/heroes/PondHero";
import { QArtHero } from "@/components/heroes/QArtHero";
import { RenfeHero } from "@/components/heroes/RenfeHero";
import { TicTacToeHero } from "@/components/heroes/TicTacToeHero";

export type ProjectHeroVisual = ComponentType<{ className?: string }>;

export const PROJECT_HERO_MAP: Record<string, ProjectHeroVisual> = {
  "tic-tac-toe": TicTacToeHero,
  "gambit-deck": GambitDeckHero,
  pond: PondHero,
  qart: QArtHero,
  bloxs: BloxsHero,
  putarenfe: RenfeHero,
};
