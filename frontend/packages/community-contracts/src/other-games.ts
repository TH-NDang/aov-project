import { eventSpan } from "./event-dates.ts"
import type { TournamentContent } from "./index.ts"

/** A game other than Arena of Valor. `mark` is a circuit mark of `@aov/ui`: the emblem of its world cup is that of the game. */
export type OtherGame = { name: string; short: string; mark: "kwc" }

const HONOR_OF_KINGS: OtherGame = { name: "Honor of Kings", short: "HoK", mark: "kwc" }

/**
 * A tournament of another game that teams of Arena of Valor play in, as an organizer's roadmap lists it. The site keeps
 * no page of it, so it is known by its months alone: the calendar of its year names it to readers, and Admin's months
 * still to come name it to editors.
 */
export type OtherGameEvent = {
  game: OtherGame
  tournament: Pick<TournamentContent, "code" | "name" | "region" | "tier" | "division" | "expectedUntil"> & {
    expectedFrom: string
  }
}

const event = (
  game: OtherGame,
  code: string,
  name: string,
  expectedFrom: string,
  division?: TournamentContent["division"],
): OtherGameEvent => ({ game, tournament: { code, name, region: "GLOBAL", tier: "S", expectedFrom, division } })

/** Those of Garena's roadmap for 2027 (`roadmaps.ts` of Stream). */
export const OTHER_GAME_EVENTS: OtherGameEvent[] = [
  event(HONOR_OF_KINGS, "kws-4", "KWS 4", "2027-01", "WOMEN"),
  event(HONOR_OF_KINGS, "kwc-2027", "KWC 2027", "2027-07"),
  event(HONOR_OF_KINGS, "kic-2027", "KIC 2027", "2027-12"),
]

/** Those whose months are not over on a day (`2027-01-31`). */
export const otherGameEventsFrom = (day: string) =>
  OTHER_GAME_EVENTS.filter(({ tournament }) => eventSpan(tournament)!.until >= day)
