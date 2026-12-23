import type { Lane } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import type { Counted, FeedHero } from "./game-feed.ts"
import { enoughPicks, needsBans, type HeroLine, type HeroOrder } from "./hero-model.ts"
import { hasTiers } from "./hero-tiers.ts"
import { LANE_WORDS } from "./question-words.ts"
import { ENOUGH_FOR_SHARE, shareText } from "./shares.ts"
import { statsHref } from "./statistics-routes.ts"
import { LANES } from "./tournament-model.ts"

type Say = (vi: string, en: string) => string
type Names = readonly [vi: string, en: string]

/** How the heroes of a competition are looked at: what orders them and the lane they play. */
export type HeroesView = { by: HeroOrder; lane: Lane | null }

/** What the heroes can be ordered by, in Vietnamese and in English, and what each counts. */
export const ORDER_WORDS: Record<HeroOrder, { name: Names; counts: Names }> = {
  presence: { name: ["Có mặt", "Presence"], counts: ["Ván được chọn hoặc bị cấm", "Games picked or banned in"] },
  tier: { name: ["Tier", "Tier"], counts: ["Từ T0 đến T4", "From T0 to T4"] },
  picks: { name: ["Chọn", "Picked"], counts: ["Ván được chọn", "Games picked in"] },
  wins: { name: ["Thắng", "Won"], counts: ["Ván thắng trong các ván được chọn", "Games won of those picked in"] },
  bans: { name: ["Cấm", "Banned"], counts: ["Ván bị cấm", "Games banned in"] },
}
const HERO_ORDERS = Object.keys(ORDER_WORDS) as HeroOrder[]

/** What the heroes of some games can be ordered by; while none of the games shows its bans, not by those. */
export const heroOrders = (counted: Counted) =>
  HERO_ORDERS.filter((order) => (order === "tier" ? hasTiers(counted) : counted.shown > 0 || !needsBans(order)))

/** The view an address asks for, with the first of the orders there are while it asks for none of them. */
export function readHeroesView(params: URLSearchParams, orders = HERO_ORDERS): HeroesView {
  return {
    by: orders.find((order) => order === params.get("by")) ?? orders[0]!,
    lane: LANES.find((lane) => lane === params.get("lane")) ?? null,
  }
}

/** The address of the heroes looked at in one way; what every reader starts with is left out of it. */
export function heroesHref(
  competitionId: string,
  { by = "presence", lane = null }: Partial<HeroesView>,
  scope?: string | null,
) {
  const params = new URLSearchParams()
  if (by !== "presence") params.set("by", by)
  if (lane) params.set("lane", lane)
  const href = statsHref(competitionId, { part: "heroes", scope })
  return params.size ? `${href}&${params}` : href
}

/** Whether a hero belongs to a lane: it played five games there, or a fifth of those it was picked in. */
export function playsLane({ lanes, picks }: Pick<HeroLine, "lanes" | "picks">, lane: Lane) {
  const games = lanes.find((item) => item.lane === lane)?.games ?? 0
  return games >= 5 || (games > 0 && games >= picks / 5)
}

/**
 * The heroes the list holds once it is narrowed to a lane: how many, which of them belong to the lane, and that their
 * figures still count every lane.
 */
export function laneNote(heroes: number, lane: Lane, text: Say) {
  const where = text(...LANE_WORDS[lane])
  return {
    count: text(`${heroes} tướng`, `${heroes} ${heroes === 1 ? "hero" : "heroes"}`),
    rule: text(`Tướng chơi ${where} từ 5 ván hoặc 20% lượt chọn`, `Heroes with 5 games or 20% of their picks ${where}`),
    figures: text("Số liệu tính mọi đường.", "The figures count every lane."),
  }
}

/** A name the way a reader types it: without tone marks, apostrophes or spaces. */
export const typed = (name: string) => foldSearchText(name).replace(/[^\p{L}\p{N}]/gu, "")

/** The heroes whose names hold what is typed. */
export function namedLike<T extends { hero: Pick<FeedHero, "name"> }>(list: T[], search: string): T[] {
  const sought = typed(search)
  return list.filter(({ hero }) => typed(hero.name).includes(sought))
}

/** What the heroes with too few picks for a win rate are told by: the picks that are enough. */
export function fewPicksTitle({ games }: Counted, text: Say) {
  const enough = enoughPicks(games)
  return text(`Dưới ${enough} lượt chọn, chưa đủ để so`, `Fewer than ${enough} picks, too few to compare`)
}

/** The share of its decided games a record won, once it is long enough for one. */
export function wonShare({ wins, losses }: Pick<HeroLine, "wins" | "losses">, below: number | null = null) {
  return wins + losses >= ENOUGH_FOR_SHARE ? shareText(wins, wins + losses, below) : null
}
