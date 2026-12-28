import type { Division, TeamDivision } from "@aov/community-contracts"

type Words = readonly [vi: string, en: string]

/** Whom a tournament is for or who plays in a team, beside its name (ADR-097). */
export const DIVISION_NAMES: Record<Division, Words> = {
  MEN: ["Nam", "Men"],
  WOMEN: ["Nữ", "Women"],
  OPEN: ["Mở rộng", "Open"],
}

/** The same where nothing around it says what it is about, as at the head of a page. */
export const EVENT_DIVISIONS: Record<Division, Words> = {
  MEN: ["Giải nam", "Men's event"],
  WOMEN: ["Giải nữ", "Women's event"],
  OPEN: ["Giải mở rộng", "Open event"],
}

export const TEAM_DIVISIONS: Record<TeamDivision, Words> = {
  MEN: ["Đội tuyển nam", "Men's team"],
  WOMEN: ["Đội tuyển nữ", "Women's team"],
}
