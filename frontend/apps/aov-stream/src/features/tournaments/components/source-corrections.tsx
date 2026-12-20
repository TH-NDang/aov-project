import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView, PublishedGame } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import {
  competitionWrongSources,
  correctedGames,
  matchOf,
  wrongSources,
  type SourcePoint,
  type WrongSource,
} from "../../../lib/source-corrections"
import { statisticsQuery } from "../../../lib/tournament-api"
import "./source-corrections.css"

/** The points of one source, each with the moment of the video that shows it. `lead` says which game a point is of. */
function Points({ source, lead }: { source: WrongSource; lead?: (point: SourcePoint) => ReactNode }) {
  const { text } = useStreamLocale()
  return (
    <ul className="tn-wrong-points">
      {source.points.map((point) => (
        <li key={point.key}>
          {lead?.(point)} {point.words}{" "}
          {point.video && (
            <a href={point.video.url} target="_blank" rel="noreferrer noopener">
              {point.video.at
                ? text(`Xem video lúc ${point.video.at}`, `See the video at ${point.video.at}`)
                : text("Xem video", "See the video")}
              <StreamIcon name="external" size={13} />
            </a>
          )}
        </li>
      ))}
    </ul>
  )
}

/** What the title of a box says of its source in one game or one match. */
function verdict(source: WrongSource, scope: "match" | "game", text: (vi: string, en: string) => string): string {
  if (source.unsettled)
    return scope === "game"
      ? text("có chỗ chưa xác minh được ở ván này", "could not be verified in full for this game")
      : text("có chỗ chưa xác minh được ở trận này", "could not be verified in full for this match")
  return scope === "game"
    ? text("ghi sai ở ván này", "is wrong about this game")
    : text("ghi sai ở trận này", "is wrong about this match")
}

/** The same for a whole competition, with how many games it is about. */
function verdictOnMany({ name, games, unsettled }: WrongSource, text: (vi: string, en: string) => string): string {
  const counted = `${games} ${games === 1 ? "game" : "games"}`
  return unsettled
    ? text(`${name} có chỗ chưa xác minh được ở ${games} ván`, `${name} could not be verified in full for ${counted}`)
    : text(`${name} ghi sai ở ${games} ván`, `${name} is wrong about ${counted}`)
}

/**
 * What the pages some games were taken from write wrong of them, so a reader who checks such a page knows why it differs
 * from this one, and what nobody could verify. `shown` is a link to the source that stands right above, which the title
 * then does not repeat.
 */
export function GameCorrections({
  games,
  scope,
  shown,
}: {
  games: PublishedGame[]
  scope: "match" | "game"
  shown?: string | null
}) {
  const { text } = useStreamLocale()
  const teams = useMemo(() => Object.assign({}, ...games.map((game) => game.teams)), [games])
  const sources = wrongSources(correctedGames(games), teams, text)
  return sources.map((source) => (
    <section key={`${source.url} ${source.unsettled}`} className="tn-wrong-source">
      <h3>
        <StreamIcon name="info" size={16} />
        <span>
          {source.url === shown ? (
            source.name
          ) : (
            <a href={source.url} target="_blank" rel="noreferrer noopener">
              {source.name}
              <StreamIcon name="external" size={13} />
            </a>
          )}{" "}
          {verdict(source, scope, text)}
        </span>
      </h3>
      <Points
        source={source}
        lead={
          scope === "match"
            ? (point) => point.number && <b>{text(`Ván ${point.number}:`, `Game ${point.number}:`)}</b>
            : undefined
        }
      />
    </section>
  ))
}

/** The same for every game of a competition, folded under its links; each point leads to its match. */
export function CompetitionCorrections({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const statistics = useQuery(statisticsQuery(view.id))
  const sources = competitionWrongSources(view, statistics.data?.sourceCorrections ?? [], text)
  return sources.map((source) => (
    <details key={`${source.url} ${source.unsettled}`} className="tn-wrong-source">
      <summary>
        <StreamIcon name="info" size={16} />
        <span>{verdictOnMany(source, text)}</span>
        <StreamIcon name="chevronDown" size={16} />
      </summary>
      <Points
        source={source}
        lead={(point) => {
          const game = text(`ván ${point.number}`, `game ${point.number}`)
          const match = matchOf(view, point.seriesId)
          return (
            <Link to={`/matches/${encodeURIComponent(point.seriesId)}`}>
              {[match, point.number && (match ? game : text(`Ván ${point.number}`, `Game ${point.number}`))]
                .filter(Boolean)
                .join(", ") || text("Trận đấu", "Match")}
              :
            </Link>
          )
        }}
      />
    </details>
  ))
}
