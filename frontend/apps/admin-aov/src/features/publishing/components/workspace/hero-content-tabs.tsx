import type { HeroContentTab } from "../../model/hero-location"

/** The element id of a content tab's panel; links and the `?tab=` address land on it. */
export const heroContentSectionId = (tab: HeroContentTab) => `hero-content-${tab}`

const HERO_CONTENT_TABS: readonly HeroContentTab[] = [
  "overview",
  "skills",
  "evaluation",
  "skins",
  "media",
  "moments",
  "videos",
]

/** The tabs a hero shows: its moments and videos belong to a saved hero, so a new one has none yet. */
export const heroContentTabs = (saved: boolean) =>
  HERO_CONTENT_TABS.filter((tab) => saved || (tab !== "moments" && tab !== "videos"))
