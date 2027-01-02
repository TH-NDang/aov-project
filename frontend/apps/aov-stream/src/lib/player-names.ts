import type {
  ActivePage,
  CommunityProfile,
  CompetitionLineups,
  CompetitionParticipant,
  CompetitionScene,
  CompetitionView,
  FeedVideo,
  FeedVideoChannel,
  LiveNow,
  PageSlice,
  PlayerContent,
  PublishedGame,
  TeamContent,
  TournamentContent,
} from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"

/*
 * Stream shows a player's tournament name in capitals (`playerName`), and a team's short tag too (`teamTag`: "eA" reads
 * "EA", as a broadcast writes it). It never edits a player or a team, so the tournament reads write them so once, as
 * their answers arrive: every screen, title, colour and search of Stream then reads the same name. A team's full name,
 * staff and casters keep their names as written.
 *
 * Inside a tournament a player goes by the name that tournament wrote for them (`shownName` of their roster line, the
 * `shownNames` of a game), which is not always the nickname of their profile: a player who changed names keeps the old
 * one in the tournaments that knew them by it. The player's own page goes by the name of their newest tournament.
 */

/** A team's short tag in capitals; scripts without capitals stay as they are. */
export const teamTag = <T extends string | null | undefined>(tag: T): T =>
  (tag ? tag.toLocaleUpperCase("en") : tag) as T

function teamsOf(teams: Record<string, TeamContent> | undefined) {
  if (!teams) return teams
  return Object.fromEntries(
    Object.entries(teams).map(([id, team]) => [id, { ...team, shortName: teamTag(team.shortName) }]),
  )
}

function playersOf(players: Record<string, PlayerContent> | undefined, shown: Record<string, string> = {}) {
  if (!players) return players
  return Object.fromEntries(
    Object.entries(players).map(([id, player]) => [
      id,
      { ...player, nickname: playerName(shown[id] ?? player.nickname) },
    ]),
  )
}

/** A roster line's name in the tournament, in capitals like the player's nickname. */
function rostersOf(rosters: CompetitionView["content"]["rosters"] | undefined) {
  if (!rosters) return rosters
  return rosters.map((line) => (line.shownName ? { ...line, shownName: playerName(line.shownName) } : line))
}

/** The names a competition's roster lines give their players; a list answer carries no rosters. */
function rosterNames(view: CompetitionView): Record<string, string> {
  const names: Record<string, string> = {}
  for (const line of view.content.rosters ?? [])
    if (line.shownName && !names[line.playerId]) names[line.playerId] = line.shownName
  return names
}

/** An award goes to a player, linked or named; the team beside it keeps its name. */
function tournamentOf(tournament: TournamentContent) {
  if (!tournament.awards?.length) return tournament
  return {
    ...tournament,
    awards: tournament.awards.map((award) => ({ ...award, recipientName: playerName(award.recipientName) })),
  }
}

/**
 * A competition; a list answer carries no players, which stays so. Its players go by the names it gave them, unless
 * `asShown` is false, as for the competitions of one player's own page, which reads those names from the rosters.
 */
export function competitionPlayerNames(view: CompetitionView, asShown = true): CompetitionView {
  const { content } = view
  if (!content) return view
  return {
    ...view,
    content: {
      ...content,
      tournament: tournamentOf(content.tournament),
      players: playersOf(content.players, asShown ? rosterNames(view) : {})!,
      rosters: rostersOf(content.rosters)!,
      teams: teamsOf(content.teams)!,
    },
  }
}

export const competitionsPlayerNames = (views: CompetitionView[]) => views.map((view) => competitionPlayerNames(view))

/** The competitions of a player's own page: players keep their profile's nickname, rosters say the rest. */
export const competitionsProfileNames = (views: CompetitionView[]) =>
  views.map((view) => competitionPlayerNames(view, false))

export const competitionPagePlayerNames = (page: PageSlice<CompetitionView>): PageSlice<CompetitionView> => ({
  ...page,
  items: page.items.map((view) => competitionPlayerNames(view)),
})

export const gamePlayerNames = (game: PublishedGame): PublishedGame => ({
  ...game,
  players: playersOf(game.players, game.shownNames)!,
  teams: teamsOf(game.teams)!,
  tournament: tournamentOf(game.tournament),
})

export const gamesPlayerNames = (games: PublishedGame[]) => games.map(gamePlayerNames)

export const lineupsPlayerNames = (lineups: CompetitionLineups): CompetitionLineups => ({
  ...lineups,
  players: lineups.players.map((player) => ({ ...player, name: playerName(player.name) })),
})

/** Who plays now: players in capitals and every team's short tag; staff and the voices of broadcasts keep their names. */
export const scenePlayerNames = (scene: CompetitionScene): CompetitionScene => ({
  ...scene,
  teams: scene.teams.map((team) => ({
    ...team,
    shortName: teamTag(team.shortName),
    players: team.players.map((player) => ({ ...player, name: playerName(player.name) })),
  })),
})

/** Players of a page of participants are written in capitals, and every team's short tag; staff keep their names. */
export const participantsPlayerNames = (
  page: PageSlice<CompetitionParticipant>,
): PageSlice<CompetitionParticipant> => ({
  ...page,
  items: page.items.map((item) => ({
    ...item,
    name: item.kind === "PLAYER" ? playerName(item.name) : item.name,
    shortName: item.kind === "TEAM" ? teamTag(item.shortName) : item.shortName,
    team: item.team ? { ...item.team, shortName: teamTag(item.team.shortName) } : item.team,
  })),
})

/**
 * A player's own page is named with their tournament name, a team's page shows its short tag in capitals; the page of a
 * person keeps its name.
 */
export const playerPageName = (profile: CommunityProfile): CommunityProfile =>
  profile.kind === "PLAYER" && profile.content
    ? { ...profile, content: { ...profile.content, name: playerName(profile.content.name) } }
    : profile.kind === "TEAM" && profile.content
      ? { ...profile, content: { ...profile.content, shortName: teamTag(profile.content.shortName) } }
      : profile

/** A player's channel goes by their tournament name, like their page. */
const channelPlayerName = (channel: FeedVideoChannel): FeedVideoChannel =>
  channel.pageKind === "PLAYER" ? { ...channel, name: playerName(channel.name) } : channel

export const feedVideoPlayerName = <T extends { channel: FeedVideoChannel }>(video: T): T => ({
  ...video,
  channel: channelPlayerName(video.channel),
})

export const feedVideosPlayerNames = <T extends { items: FeedVideo[] }>(list: T): T => ({
  ...list,
  items: list.items.map(feedVideoPlayerName),
})

export const livePlayerNames = (now: LiveNow): LiveNow => ({
  ...now,
  live: now.live.map(feedVideoPlayerName),
  upcoming: now.upcoming.map(feedVideoPlayerName),
  ended: now.ended.map(feedVideoPlayerName),
})

export const pagesPlayerNames = (pages: { items: ActivePage[] }) => ({
  items: pages.items.map((page) => (page.kind === "PLAYER" ? { ...page, name: playerName(page.name) } : page)),
})
