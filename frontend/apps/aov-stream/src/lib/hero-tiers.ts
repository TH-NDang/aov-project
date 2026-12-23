import type { Lane } from "@aov/community-contracts"
import {
  draftTier,
  draftTierMove,
  HERO_TIERS,
  TIER_PRESENCE,
  type DraftFigures,
  type HeroTier,
  type TierMove,
  type TierReading,
} from "@aov/ui/lib/hero-tier"
import { periodLine } from "./facts-model.ts"
import { countGames, feedScope, type Counted, type FeedPeriod, type GameFeed } from "./game-feed.ts"
import { heroLine, type HeroLine, type HeroRecord } from "./hero-model.ts"
import { ENOUGH_FOR_SHARE } from "./shares.ts"
import { statsHref } from "./statistics-routes.ts"
import { LANES } from "./tournament-model.ts"

type Say = (vi: string, en: string) => string

/** The games two parts of a competition need before a change of tier between them is looked for. */
const ENOUGH_TO_COMPARE = 20

const figuresOf = (line: Pick<HeroLine, "seen" | "wins" | "losses">, { shown }: Counted): DraftFigures => ({
  games: shown,
  present: line.seen,
  wins: line.wins,
  losses: line.losses,
})
const NOT_SEEN = { seen: 0, wins: 0, losses: 0 }

/** Whether enough games show their bans for heroes to have a tier. */
export const hasTiers = ({ shown }: Counted) => shown >= ENOUGH_FOR_SHARE

/** The tier of a hero in the games counted; null while too few of them show their bans. */
export const heroTier = (line: Pick<HeroLine, "seen" | "wins" | "losses">, counted: Counted): TierReading | null =>
  hasTiers(counted) ? draftTier(figuresOf(line, counted)) : null

export type TieredHero = { line: HeroLine; reading: TierReading; move: TierMove | null }
export type TierRow = { tier: HeroTier; heroes: TieredHero[] }

/** What became of the heroes in one part of a competition, and how many games it counts. */
export type TierPart = { records: Map<string, HeroRecord>; counted: Counted }

/**
 * The heroes of the games counted in the rows of their tiers, the strongest first in each; `before` are the games a hero
 * is compared with, to mark those whose tier changed by more than chance.
 */
export function tierRows({ records, counted }: TierPart, before: TierPart | null = null): TierRow[] {
  const compared = before && Math.min(before.counted.shown, counted.shown) >= ENOUGH_TO_COMPARE ? before.counted : null
  const heroes = [...records.values()]
    .map(heroLine)
    .flatMap((line): TieredHero[] => {
      const reading = heroTier(line, counted)
      if (!reading) return []
      const known = before?.records.get(line.hero.key)
      const was = compared && figuresOf(known ? heroLine(known) : NOT_SEEN, compared)
      return [{ line, reading, move: was && draftTierMove(was, figuresOf(line, counted)) }]
    })
    .sort((x, y) => y.reading.score - x.reading.score || y.line.picks - x.line.picks)
  return HERO_TIERS.map((tier) => ({ tier, heroes: heroes.filter(({ reading }) => reading.tier === tier) }))
}

/** The parts of a competition tiers can be read of, in the order they were played. */
export const tierPeriods = (feed: GameFeed): FeedPeriod[] =>
  periodLine(feed).filter((period) => hasTiers(countGames(feedScope(feed, period.key).feed.games)))

/** The address of every hero in tiers, narrowed to a lane and to one part of the competition where it is. */
export function tiersHref(
  competitionId: string,
  { lane = null, scope = null }: { lane?: Lane | null; scope?: string | null } = {},
) {
  const href = statsHref(competitionId, { part: "tiers", scope })
  return lane ? `${href}&lane=${lane}` : href
}

/** The lane an address narrows the tiers to. */
export const readTierLane = (params: URLSearchParams): Lane | null =>
  LANES.find((lane) => lane === params.get("lane")) ?? null

/** How much presence a tier takes, in words. */
export function tierRule(tier: HeroTier, text: Say) {
  const from: number | undefined = tier < 4 ? TIER_PRESENCE[tier as 0 | 1 | 2 | 3] : undefined
  return from == null
    ? text(`Có mặt dưới khoảng ${TIER_PRESENCE[3]}% số ván`, `Seen in under about ${TIER_PRESENCE[3]}% of games`)
    : text(`Có mặt từ khoảng ${from}% số ván`, `Seen in about ${from}% of games or more`)
}

/** How the tiers are worked out, for a reader who asks. */
export const tierHelp = (text: Say) =>
  text(
    "Tính theo tỷ lệ ván có mặt (được chọn hoặc bị cấm), thắng nhiều thì cộng thêm một ít, thua nhiều thì trừ bớt.",
    "From the share of games a hero is seen in, picked or banned, moved up a little by winning and down by losing.",
  )

/** What moved a hero off the tier its presence alone gives; null where its wins did not. */
export function tierReason({ tier, byPresence }: TierReading, text: Say) {
  if (tier === byPresence) return null
  return tier < byPresence
    ? text(`Thắng nhiều nên lên từ T${byPresence}`, `Winning lifts it from T${byPresence}`)
    : text(`Thua nhiều nên xuống từ T${byPresence}`, `Losing drops it from T${byPresence}`)
}
