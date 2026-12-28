import {
  AitlasHero,
  FinanceHubHero,
  GuideToursHero,
  OneToManyHero,
  OpenGovernHero,
  PicksTrackerHero,
  RestauManagerHero,
} from "@/components/heroes";
import { PondHero } from "@/components/heroes/PondHero";
import {
  PROJECT_HERO_MAP,
  type ProjectHeroVisual,
} from "@/lib/project-heroes";

export const ARCHIVED_PROJECT_HERO_MAP: Record<string, ProjectHeroVisual> = {
  aitlas: AitlasHero,
  restauramanager: RestauManagerHero,
  guidetours: GuideToursHero,
  financehub: FinanceHubHero,
  pickstracker: PicksTrackerHero,
  pond: PondHero,
  onetomany: OneToManyHero,
  opengovern: OpenGovernHero,
};

export const ALL_PROJECT_HERO_MAP: Record<string, ProjectHeroVisual> = {
  ...PROJECT_HERO_MAP,
  ...ARCHIVED_PROJECT_HERO_MAP,
};
