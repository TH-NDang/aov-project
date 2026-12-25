import type { CompetitionView, Lane, ProfileMember } from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"
import { LANES } from "./tournament-model.ts"

/** One player of a starting lineup, with the page or the player record the name opens. */
export type LineupSeat = { key: string; name: string; lane: Lane; captain: boolean; to: string | null }

const inLaneOrder = (seats: LineupSeat[]) => seats.sort((a, b) => LANES.indexOf(a.lane) - LANES.indexOf(b.lane))

/** A lineup is worth drawing from this many players on; fewer read better as rows. */
const DRAWN = 3

/** The starters of a team's own roster, lane by lane, named in capitals; null when too few of them have a lane. */
export function rosterLineup(roster: ProfileMember[]): LineupSeat[] | null {
  const seats = roster.flatMap((member, at): LineupSeat[] =>
    member.standing === "ACTIVE" && member.lane
      ? [
          {
            key: `${member.pageId ?? member.name}:${at}`,
            name: playerName(member.name),
            lane: member.lane,
            captain: !!member.captain,
            to: member.pageId ? `/pages/${member.pageId}` : null,
          },
        ]
      : [],
  )
  return seats.length >= DRAWN ? inLaneOrder(seats) : null
}

/** The starters a team registered for a competition, lane by lane. */
function registeredSeats({ content: { rosters, players } }: CompetitionView, teamId: string): LineupSeat[] {
  const seats = rosters.flatMap((row): LineupSeat[] => {
    const name = players[row.playerId]?.nickname
    if (row.teamId !== teamId || row.status !== "ACTIVE" || !row.lane || !name) return []
    const { playerId, lane, captain } = row
    return [{ key: playerId, name, lane, captain: captain === true, to: `/players/${playerId}` }]
  })
  return inLaneOrder(seats)
}

export type CompetitionLineup = { view: CompetitionView; seats: LineupSeat[] }

/** The starters a team registered in the newest of its competitions that lists them, lane by lane. */
export function competitionLineup(views: CompetitionView[], teamId: string): CompetitionLineup | null {
  for (const view of views) {
    const seats = registeredSeats(view, teamId)
    if (seats.length >= DRAWN) return { view, seats }
  }
  return null
}

/**
 * The starters a player was registered with for a competition, lane by lane, without the player; none for a player who
 * left the team before it was over.
 */
export function teammates(view: CompetitionView, teamId: string, playerId: string): LineupSeat[] {
  const own = view.content.rosters.find((row) => row.teamId === teamId && row.playerId === playerId)
  if (!own || own.status === "INACTIVE") return []
  return registeredSeats(view, teamId).filter((seat) => seat.key !== playerId)
}

/** A roster older than this, in days, says who used to play together, not who does. */
const CURRENT = 365

/** Whether a competition is recent enough for its rosters to be the teams of today. */
export function isRecentRoster({ content: { tournament } }: CompetitionView, now: number) {
  const last = Date.parse(tournament.endsOn || tournament.startsOn || "")
  return Number.isNaN(last) ? tournament.year === new Date(now).getUTCFullYear() : now - last < CURRENT * 86_400_000
}
