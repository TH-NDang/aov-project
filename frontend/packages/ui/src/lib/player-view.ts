import { localeText } from "./locale-text.ts"
import { playerName } from "./player-name.ts"
import type { LibraryPlayedMatch, LibraryPlayedTeam, LibraryVersion, LibraryVideo } from "./video-library.ts"

/*
 * The videos that follow one player through a match (ADR-111). The channels of each region title theirs in their own
 * language and as loudly as they like, so the sites name one by what it shows, in the reader's language, and keep the
 * channel's title beside that name.
 */

/** A team as a headline names it: its short tag, in capitals as broadcasts write it. */
export const playedTeamTag = (team: Pick<LibraryPlayedTeam, "name" | "shortName">) =>
  team.shortName?.toLocaleUpperCase("en") || team.name

/** "SGP vs FW", the player's team first; null for a match whose two teams are not both known. */
export function playedTeams(match: Pick<LibraryPlayedMatch, "teams">, locale: string) {
  const [own, other] = match.teams
  if (!own || !other) return null
  return localeText(locale)(
    `${playedTeamTag(own)} gặp ${playedTeamTag(other)}`,
    `${playedTeamTag(own)} vs ${playedTeamTag(other)}`,
  )
}

const language = (locale: string) => locale.split("-")[0]

/** Whether the channel titles its videos in another language than the reader's. */
export const titledAbroad = (video: Pick<LibraryVideo, "channel">, locale: string) =>
  language(video.channel.locale) !== language(locale)

/**
 * The name of a player's-view video by its player and match. While the player is not certain, one in another language
 * than the reader's is called by its kind; every other video keeps its title, which null says.
 */
export function playerViewTitle(video: Pick<LibraryVideo, "playerView" | "playerMatch" | "channel">, locale: string) {
  const text = localeText(locale)
  const followed = video.playerMatch
  if (!followed)
    return video.playerView && titledAbroad(video, locale)
      ? text("Góc nhìn tuyển thủ", "Player POV")
      : null
  const player = playerName(followed.playerName)
  const [own, other] = followed.match?.teams.map(playedTeamTag) ?? []
  return own && other
    ? text(`Góc nhìn ${player}: ${own} gặp ${other}`, `${player}'s POV: ${own} vs ${other}`)
    : text(`Góc nhìn ${player}`, `${player}'s POV`)
}

/** Whether a row of a list plays this video: its own, or the version of another channel. */
export const holdsVideo = (video: Pick<LibraryVideo, "id" | "versions">, id: string | null) =>
  video.id === id || video.versions.some((version) => version.id === id)

const versionOf = (video: LibraryVideo): LibraryVersion => ({
  id: video.id,
  form: video.form,
  title: video.title,
  publishedAt: video.publishedAt,
  durationSeconds: video.durationSeconds,
  heroIds: video.heroIds,
  games: video.games,
  channel: video.channel,
})

/** The video with the version of another channel in its place, and itself among the versions. */
export function asVersion(video: LibraryVideo, id: string | null): LibraryVideo {
  const chosen = video.versions.find((version) => version.id === id)
  if (!chosen) return video
  return {
    ...video,
    ...chosen,
    // The views were counted for the other upload.
    viewCount: null,
    versions: [versionOf(video), ...video.versions.filter((version) => version !== chosen)],
  }
}

/** The video as the channel of the reader's language has it, where that one followed the player too. */
export function inReadersLanguage(video: LibraryVideo, locale: string): LibraryVideo {
  if (video.channel.locale === locale) return video
  return asVersion(video, video.versions.find((version) => version.channel.locale === locale)?.id ?? null)
}

/** The language of a channel in the reader's words, such as "Thai"; null where the browser knows no name for it. */
export function channelLanguage(channelLocale: string, locale: string) {
  try {
    // A market's language is named with its region only where that tells it apart.
    const tag = channelLocale.startsWith("zh") ? channelLocale : channelLocale.split("-")[0]!
    const name = new Intl.DisplayNames(locale, { type: "language" }).of(tag)
    return name && name !== tag ? name : null
  } catch {
    return null
  }
}
