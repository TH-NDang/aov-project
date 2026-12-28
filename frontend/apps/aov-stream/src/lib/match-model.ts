import type {
  CompetitionPlan,
  CompetitionView,
  PlannedMatch,
  PublishedGame,
  ResolvedMatch,
  SeriesContent,
  VideoLink,
} from "@aov/community-contracts"
import { currentTimeZone, isValidTimeZone } from "@aov/ui/lib/time-zone"
import { readVideoLink } from "@aov/ui/lib/video-playback"

export type CompetitionMatch = {
  competition: CompetitionView
  match: PlannedMatch
  result?: ResolvedMatch
}

export function competitionMatches(competitions: CompetitionView[]): CompetitionMatch[] {
  return competitions.flatMap((competition) => {
    const results = new Map(competition.content.resolved.map((result) => [result.key, result]))
    return competition.content.plan.matches.map((match) => ({ competition, match, result: results.get(match.key) }))
  })
}

/** The zone whose calendar an event is played on; the reader's own while its plan names none. */
export const planZone = (plan: Pick<CompetitionPlan, "timezone">) =>
  isValidTimeZone(plan.timezone) ? plan.timezone : currentTimeZone()

export function competitionMatchHref(competitionId: string, key: string) {
  return `/competitions/${encodeURIComponent(competitionId)}/matches/${encodeURIComponent(key)}`
}

export function matchSeriesId(entry: CompetitionMatch) {
  return entry.result?.seriesId || entry.match.seriesId || undefined
}

export function findSeriesMatch(competition: CompetitionView, seriesId: string) {
  return competitionMatches([competition]).find((entry) => matchSeriesId(entry) === seriesId)
}

/** A scheduled time alone is not evidence that a match is live or complete. */
export function matchState(entry: Pick<CompetitionMatch, "match" | "result">, now = Date.now()) {
  const { scoreA, scoreB } = entry.result || {}
  if (scoreA != null && scoreB != null) {
    return Math.max(scoreA, scoreB) >= Math.floor(entry.match.bestOf / 2) + 1 && scoreA !== scoreB
      ? "FINISHED"
      : "SCORED"
  }
  const at = Date.parse(entry.match.scheduledAt || "")
  return Number.isNaN(at) ? "UNSCHEDULED" : at > now ? "UPCOMING" : "PENDING"
}

export function orderedMatchGames(games: PublishedGame[], seriesId: string) {
  return games.filter((game) => game.content.seriesId === seriesId).sort((a, b) => a.content.number - b.content.number)
}

/** The games whose every hero is picked; one being drafted while its match is played shows on its match's page alone. */
export const pickedGames = (games: PublishedGame[]) => games.filter((game) => !game.drafting)

/** One video, whatever form its link takes: the YouTube video it plays, else the link itself. */
const videoKey = (url?: string | null) => {
  const text = (url ?? "").trim()
  return text ? (readVideoLink(text)?.providerVideoId ?? text) : ""
}

/**
 * The other videos of a match and of its games, such as a re-stream with commentators of another language, each once and
 * never one that is the main video of the match or of one of its games: those are watched in the match itself.
 */
export function otherMatchVideos(
  series: Pick<SeriesContent, "sourceUrl" | "otherVideos"> | null | undefined,
  games: PublishedGame[],
): VideoLink[] {
  const seen = new Set([series?.sourceUrl, ...games.map((game) => game.content.sourceUrl)].map(videoKey))
  const links: VideoLink[] = []
  for (const link of [...(series?.otherVideos ?? []), ...games.flatMap((game) => game.content.otherVideos ?? [])]) {
    const key = videoKey(link.url)
    if (!key || seen.has(key)) continue
    seen.add(key)
    links.push(link)
  }
  return links
}
