import type {
  CompetitionParticipant,
  CompetitionView,
  Lane,
  PersonRole,
  PlayerContent,
  TeamContent,
} from "@aov/community-contracts"
import { competitionMatches, type CompetitionMatch } from "./match-model.ts"
import { finishPlaces } from "./podium.ts"
import { teamRecord, type TeamRecord } from "./standings-model.ts"

const startOf = (view: CompetitionView) =>
  Date.parse(view.content.tournament.startsOn || "") || Date.UTC(view.content.tournament.year || 0, 0, 1)

/** Competitions by when they started, the newest first; the order the API gave stays among those of one day. */
export const newestFirst = (views: CompetitionView[]) => [...views].sort((a, b) => startOf(b) - startOf(a))

/**
 * The place a team took in a competition: its line of the final table, or where the podium puts it, so a team out in
 * the last bracket's lower final is third here as it is on the competition's page.
 */
export const teamPlace = (view: CompetitionView, teamId: string): string | null =>
  finishPlaces(view).get(teamId) ?? null

/** The matches of a competition a team stands in. */
export const teamMatches = (view: CompetitionView, teamId: string): CompetitionMatch[] =>
  competitionMatches([view]).filter(({ match, result }) =>
    [result?.teamAId || match.a.teamId, result?.teamBId || match.b.teamId].includes(teamId),
  )

export type TeamSeason = {
  view: CompetitionView
  place: string | null
  entries: CompetitionMatch[]
  record: TeamRecord
}

/**
 * Whether a place is a title: the first of a competition of its own. Winning a qualifier or another part of a
 * competition is none.
 */
export const isTitleSeason = ({ view, place }: { view: CompetitionView; place: string | null }) =>
  place === "1" &&
  !view.content.tournament.parentTournamentId &&
  view.content.tournament.competitionType !== "QUALIFIER"

export type TeamProfile = {
  team: TeamContent
  seasons: TeamSeason[]
  titles: number
  won: number
  lost: number
}

/** A team as its published competitions show it, named as the newest of them names it. */
export function teamProfile(views: CompetitionView[], teamId: string): TeamProfile | null {
  const played = newestFirst(views).filter((view) => view.content.teams[teamId])
  if (!played.length) return null
  const seasons = played.map((view): TeamSeason => {
    const entries = teamMatches(view, teamId)
    return { view, place: teamPlace(view, teamId), entries, record: teamRecord(entries, teamId) }
  })
  return {
    team: played[0]!.content.teams[teamId]!,
    seasons,
    titles: seasons.filter(isTitleSeason).length,
    won: seasons.reduce((sum, season) => sum + season.record.won, 0),
    lost: seasons.reduce((sum, season) => sum + season.record.lost, 0),
  }
}

export type PlayerSeason = {
  view: CompetitionView
  /** The name the tournament knew the player by: its roster line's, else the nickname of their profile. */
  name: string
  teamId: string | null
  team: TeamContent | null
  lane: Lane | null
  place: string | null
  awards: string[]
  mvps: number
}

export type PlayerProfile = {
  /** The player, by the name of their newest tournament. */
  player: PlayerContent
  lane: Lane | null
  seasons: PlayerSeason[]
  titles: number
  mvps: number
  awards: number
}

/** A player as the published competitions that registered them show it, named as their newest tournament names them. */
export function playerProfile(views: CompetitionView[], playerId: string): PlayerProfile | null {
  const played = newestFirst(views).filter((view) => view.content.players[playerId])
  if (!played.length) return null
  const seasons = played.map((view): PlayerSeason => {
    const { rosters, teams, tournament, series, players } = view.content
    const line = rosters.find((row) => row.playerId === playerId)
    return {
      view,
      name: line?.shownName ?? players[playerId]!.nickname,
      teamId: line?.teamId ?? null,
      team: line ? (teams[line.teamId] ?? null) : null,
      lane: line?.lane ?? null,
      place: line ? teamPlace(view, line.teamId) : null,
      awards: (tournament.awards ?? []).filter((award) => award.playerId === playerId).map((award) => award.title),
      mvps: Object.values(series).filter((match) => match.mvpPlayerId === playerId).length,
    }
  })
  const newest = played[0]!.content.players[playerId]!
  const player = { ...newest, nickname: seasons[0]!.name }
  return {
    player,
    lane: player.lane ?? seasons.find((season) => season.lane)?.lane ?? null,
    seasons,
    titles: seasons.filter(isTitleSeason).length,
    mvps: seasons.reduce((sum, season) => sum + season.mvps, 0),
    awards: seasons.reduce((sum, season) => sum + season.awards.length, 0),
  }
}

export type PersonSeason = {
  view: CompetitionView
  /** What they did, with the wording a team's staff list gives. */
  roles: { role: PersonRole; title: string | null }[]
  teamId: string | null
  team: TeamContent | null
  /** Matches whose own crew names them, besides the crew of the whole competition. */
  matches: number
}

export type PersonProfile = { name: string; roles: PersonRole[]; seasons: PersonSeason[] }

/** Someone of the broadcast or of a team's staff, as the published competitions that name them show it. */
export function personProfile(views: CompetitionView[], pageId: string): PersonProfile | null {
  const named = newestFirst(views).filter((view) => view.content.people?.[pageId])
  if (!named.length) return null
  const seasons = named.map((view): PersonSeason => {
    const { tournament, series, teams } = view.content
    const staff = (tournament.staff ?? []).filter((member) => member.pageId === pageId)
    const crews = Object.values(series).map((match) => (match.broadcast ?? []).filter((one) => one.pageId === pageId))
    const roles = new Map<PersonRole, string | null>()
    for (const { role, title } of staff) if (!roles.get(role)) roles.set(role, title?.trim() || null)
    for (const { role } of [...(tournament.broadcast ?? []).filter((one) => one.pageId === pageId), ...crews.flat()])
      if (!roles.has(role)) roles.set(role, null)
    const teamId = staff[0]?.teamId ?? null
    return {
      view,
      roles: [...roles].map(([role, title]) => ({ role, title })),
      teamId,
      team: teamId ? (teams[teamId] ?? null) : null,
      matches: crews.filter((crew) => crew.length).length,
    }
  })
  return {
    name: named[0]!.content.people![pageId]!.name,
    roles: [...new Set(seasons.flatMap((season) => season.roles.map(({ role }) => role)))],
    seasons,
  }
}

/** The kinds of page that published competitions list, whether or not they have a public page of their own. */
export const isParticipantKind = (kind: string | null | undefined): kind is CompetitionParticipant["kind"] =>
  kind === "TEAM" || kind === "PLAYER" || kind === "PERSON"

/** Where a participant's name leads. */
export const participantPath = ({ kind, id }: Pick<CompetitionParticipant, "kind" | "id">) =>
  `/${{ TEAM: "teams", PLAYER: "players", PERSON: "people" }[kind]}/${id}`

export type TeamStint = { teamId: string; team: TeamContent; from: number | null; to: number | null; seasons: number }

/** The teams a player was registered with, the latest first; seasons in a row with one team are one stint. */
export function playerStints(seasons: PlayerSeason[]): TeamStint[] {
  const stints: TeamStint[] = []
  for (const { view, teamId, team } of seasons) {
    if (!teamId || !team) continue
    const { year, startsOn } = view.content.tournament
    const at = year ?? (Number(startsOn?.slice(0, 4)) || null)
    const last = stints.at(-1)
    if (last?.teamId === teamId) {
      last.from = at ?? last.from
      last.seasons += 1
    } else stints.push({ teamId, team, from: at, to: at, seasons: 1 })
  }
  return stints
}

/**
 * The short names of a list of teams, as a phone shows them: each team's short name, told apart where two share one. Where the full
 * name of one is the other's with words added (a women's team named "Deep Cross Gaming" and the word for women), the
 * short name takes those words ("DCG" and the same word);
 * otherwise a team sharing its short name shows its full name. Small and capital letters make no difference to a reader.
 */
export function listedShortNames(teams: readonly { id: string; name: string; shortName?: string | null }[]) {
  const named = new Map<string, string>()
  const byShort = new Map<string, { id: string; name: string; short: string }[]>()
  for (const team of teams) {
    const short = team.shortName?.trim() || team.name
    const key = short.toLowerCase()
    byShort.set(key, [...(byShort.get(key) ?? []), { id: team.id, name: team.name.trim(), short }])
  }
  for (const group of byShort.values()) {
    const base = [...group].sort((x, y) => x.name.length - y.name.length)[0]!
    for (const team of group) {
      if (group.length === 1 || team === base) named.set(team.id, team.short)
      else if (team.name.startsWith(`${base.name} `))
        named.set(team.id, `${base.short} ${team.name.slice(base.name.length + 1)}`)
      else named.set(team.id, team.name)
    }
  }
  return named
}
