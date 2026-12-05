import type {
  CommunityProfile,
  CompetitionLineups,
  CompetitionParticipant,
  CompetitionView,
  PageSlice,
  PlayerContent,
  PublishedGame,
  TournamentContent,
} from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"

/*
 * Stream shows a player's tournament name in capitals (`playerName`). It never edits a player, so the tournament reads
 * write the names so once, as their answers arrive: every screen, title, colour and search of Stream then reads the
 * same name. Teams, staff and casters keep their names as written.
 */

function playersOf(players: Record<string, PlayerContent> | undefined) {
  if (!players) return players
  return Object.fromEntries(
    Object.entries(players).map(([id, player]) => [id, { ...player, nickname: playerName(player.nickname) }]),
  )
}

/** An award goes to a player, linked or named; the team beside it keeps its name. */
function tournamentOf(tournament: TournamentContent) {
  if (!tournament.awards?.length) return tournament
  return {
    ...tournament,
    awards: tournament.awards.map((award) => ({ ...award, recipientName: playerName(award.recipientName) })),
  }
}

/** A competition; a list answer carries no players, which stays so. */
export function competitionPlayerNames(view: CompetitionView): CompetitionView {
  const { content } = view
  if (!content) return view
  return {
    ...view,
    content: { ...content, tournament: tournamentOf(content.tournament), players: playersOf(content.players)! },
  }
}

export const competitionsPlayerNames = (views: CompetitionView[]) => views.map(competitionPlayerNames)

export const competitionPagePlayerNames = (page: PageSlice<CompetitionView>): PageSlice<CompetitionView> => ({
  ...page,
  items: page.items.map(competitionPlayerNames),
})

export const gamePlayerNames = (game: PublishedGame): PublishedGame => ({
  ...game,
  players: playersOf(game.players)!,
  tournament: tournamentOf(game.tournament),
})

export const gamesPlayerNames = (games: PublishedGame[]) => games.map(gamePlayerNames)

export const lineupsPlayerNames = (lineups: CompetitionLineups): CompetitionLineups => ({
  ...lineups,
  players: lineups.players.map((player) => ({ ...player, name: playerName(player.name) })),
})

/** Teams and staff of a page of participants keep their names; players are written in capitals. */
export const participantsPlayerNames = (
  page: PageSlice<CompetitionParticipant>,
): PageSlice<CompetitionParticipant> => ({
  ...page,
  items: page.items.map((item) => (item.kind === "PLAYER" ? { ...item, name: playerName(item.name) } : item)),
})

/** A player's own page is named with their tournament name; the page of a team or a person keeps its name. */
export const playerPageName = (profile: CommunityProfile): CommunityProfile =>
  profile.kind === "PLAYER" && profile.content
    ? { ...profile, content: { ...profile.content, name: playerName(profile.content.name) } }
    : profile
