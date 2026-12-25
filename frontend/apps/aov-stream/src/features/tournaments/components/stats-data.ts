import type { CompetitionView } from "@aov/community-contracts"
import { countGames, feedScope, type Counted, type FeedPeriod, type GameFeed } from "../../../lib/game-feed"
import { heroRecords, type HeroRecord } from "../../../lib/hero-model"

/** What every part of the statistics is drawn from. */
export type StatsData = {
  view: CompetitionView
  /** Every published game of the competition. */
  whole: GameFeed
  /** The games counted: all of them, or those of the period the address names. */
  feed: GameFeed
  period: FeedPeriod | null
  /** How many games those are, and how many of them show their bans. */
  counted: Counted
  /** What became of each hero in the games counted. */
  records: Map<string, HeroRecord>
}

/** The statistics of a competition for the period an address names, or for all of it where it names none. */
export function statsOf(whole: GameFeed, scope: string | null): StatsData {
  const { feed, period } = feedScope(whole, scope)
  return { view: whole.view, whole, feed, period, counted: countGames(feed.games), records: heroRecords(feed) }
}
