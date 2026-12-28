import type { TournamentContent } from "@aov/community-contracts"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"

/** A game other than Arena of Valor. The mark of the Honor of Kings World Cup is the emblem of its game. */
export type OtherGame = { name: string; short: string; mark: CircuitMarkId }

const HONOR_OF_KINGS: OtherGame = { name: "Honor of Kings", short: "HoK", mark: "kwc" }

/**
 * A tournament of another game that teams of Arena of Valor play in, as an organizer's roadmap lists it. The site keeps
 * no page of it, so it is known by its months alone and only the calendar of its year names it.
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

/** Those of Garena's roadmap for 2027 (`roadmaps.ts`). */
export const OTHER_GAME_EVENTS: OtherGameEvent[] = [
  event(HONOR_OF_KINGS, "kws-4", "KWS 4", "2027-01", "WOMEN"),
  event(HONOR_OF_KINGS, "kwc-2027", "KWC 2027", "2027-07"),
  event(HONOR_OF_KINGS, "kic-2027", "KIC 2027", "2027-12"),
]
