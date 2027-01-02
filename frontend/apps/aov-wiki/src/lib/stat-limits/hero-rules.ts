import type { LimitLine } from "./stat-limits.ts"

/** What a hero's kit does to a stat that no other hero's does. */
export interface HeroRule {
  /** The hero's code, as its page's address names it. */
  hero: string
  line: LimitLine
}

/** In the order of the board: cooldown, attack speed, critical chance, pierce, lifesteal, resistance. */
export const HERO_RULES: readonly HeroRule[] = [
  {
    hero: "thorne",
    line: {
      words: [
        "Giảm hồi chiêu không rút ngắn chiêu nào. Mỗi 1% đổi thành 4 công vật lý.",
        "Cooldown reduction shortens none of its abilities. Each 1% turns into 4 attack damage.",
      ],
    },
  },
]
