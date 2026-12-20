import type {
  CompetitionView,
  CorrectedGame,
  PublishedGame,
  Selection,
  SourceCorrection,
  TeamContent,
} from "@aov/community-contracts"
import { correctionWords, sourceName } from "@aov/community-contracts/source-corrections"
import { readVideoLink, videoWatchUrl } from "@aov/ui/lib/video-playback"
import { videoClock } from "./watch-words.ts"

type Say = (vi: string, en: string) => string
type Teams = Record<string, Pick<TeamContent, "name" | "shortName">>

/** One point on which a source is wrong, in words that follow its name. */
export type SourcePoint = {
  key: string
  gameId: string
  seriesId: string
  /** The number of the game in its match. */
  number: number | null
  words: string
  /** Where the video shows it; `at` is the second, written as the player of the video writes it. */
  video: { url: string; at: string | null } | null
}
/** A page the games were taken from that is wrong on some of them, or, when `unsettled`, that nobody could verify. */
export type WrongSource = { url: string; unsettled: boolean; name: string; games: number; points: SourcePoint[] }

/** The video that shows a point, opened at its second where the player can. */
function videoOf(point: SourceCorrection): SourcePoint["video"] {
  if (!point.evidenceUrl) return null
  const second = point.evidenceSecond ?? 0
  const video = readVideoLink(point.evidenceUrl)
  if (!video || !second) return { url: point.evidenceUrl, at: null }
  return { url: videoWatchUrl({ ...video, startSeconds: second }), at: videoClock(second) }
}

/**
 * The pages that are wrong, each with its points in the order of the games. What nobody could verify of a page stands
 * apart from what is known to be wrong, after it.
 */
export function wrongSources(games: CorrectedGame[], teams: Teams, text: Say): WrongSource[] {
  const wrong = new Map<string, SourcePoint[]>()
  const doubted = new Map<string, SourcePoint[]>()
  for (const game of games)
    for (const [index, point] of game.corrections.entries()) {
      const words = correctionWords(point, teams, text)
      if (!words) continue
      const pages = point.unsettled ? doubted : wrong
      const points = pages.get(point.sourceUrl) ?? []
      points.push({
        key: `${game.id}:${index}`,
        gameId: game.id,
        seriesId: game.seriesId,
        number: game.number ?? null,
        words,
        video: videoOf(point),
      })
      pages.set(point.sourceUrl, points)
    }
  return [wrong, doubted].flatMap((pages) =>
    [...pages].map(([url, points]) => ({
      url,
      unsettled: pages === doubted,
      name: sourceName(url),
      games: new Set(points.map((point) => point.gameId)).size,
      points,
    })),
  )
}

/** The published games whose source is wrong, with the names the game shows for their heroes. */
export function correctedGames(games: PublishedGame[]): CorrectedGame[] {
  return games.flatMap((game) => {
    const corrections = game.content.sourceCorrections ?? []
    if (!corrections.length) return []
    const named = (hero?: Selection | null) =>
      hero && { ...hero, name: game.catalog.heroes.find((known) => known.id === hero.id)?.name ?? hero.name }
    return {
      id: game.id,
      seriesId: game.content.seriesId,
      number: game.content.number,
      corrections: corrections.map((point) => ({
        ...point,
        written: named(point.written),
        correct: named(point.correct),
      })),
    }
  })
}

/** The wrong sources of a competition, their points from its first match to its last. */
export function competitionWrongSources(view: CompetitionView, games: CorrectedGame[], text: Say): WrongSource[] {
  const start = (game: CorrectedGame) => {
    const at = Date.parse(view.content.series[game.seriesId]?.scheduledAt ?? "")
    return Number.isNaN(at) ? Number.MAX_SAFE_INTEGER : at
  }
  const ordered = [...games].sort(
    (a, b) => start(a) - start(b) || a.seriesId.localeCompare(b.seriesId) || (a.number ?? 0) - (b.number ?? 0),
  )
  return wrongSources(ordered, view.content.teams, text)
}

/** The two teams of a match of a competition in short, for a point read away from it. */
export function matchOf(view: CompetitionView, seriesId: string): string | null {
  const series = view.content.series[seriesId]
  const [a, b] = [series?.teamAId, series?.teamBId].map((id) => view.content.teams[id ?? ""])
  return a && b ? `${a.shortName || a.name} – ${b.shortName || b.name}` : null
}
