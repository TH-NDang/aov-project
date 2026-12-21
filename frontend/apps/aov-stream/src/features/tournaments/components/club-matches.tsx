import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { seasonMatches, type SeasonMatch } from "../../../lib/club-model"
import { stageName } from "../../../lib/match-labels"
import type { TeamRecord } from "../../../lib/team-draft-model"
import { watchHref } from "../../../lib/watch-routes"
import "./club-matches.css"

/**
 * The matches of a team's season, the latest first, one chip each: the other team's logo and the games each side won,
 * in the colours results have everywhere; the result and the other team in words are the chip's tip. A chip opens its
 * match, and the name of a stage stands over its matches. The row slides sideways under the thumb.
 */
export function ClubMatches({ view, record }: { view: CompetitionView; record: TeamRecord }) {
  const { text } = useStreamLocale()
  const matches = seasonMatches(record).reverse()
  if (!matches.length) return null
  const groups: { stage: string | null; matches: SeasonMatch[] }[] = []
  for (const match of matches) {
    const last = groups.at(-1)
    if (last && last.stage === match.stage) last.matches.push(match)
    else groups.push({ stage: match.stage, matches: [match] })
  }
  const won = matches.filter((match) => match.won === true).length
  const lost = matches.filter((match) => match.won === false).length
  const named = groups.length > 1
  return (
    <section className="tn-club-matches" aria-labelledby="tn-club-matches">
      <h3 id="tn-club-matches">
        {text("Các trận", "Matches")}
        <small>{text(`thắng ${won}, thua ${lost}, mới nhất trước`, `won ${won}, lost ${lost}, latest first`)}</small>
      </h3>
      <div className="tn-club-matches-row">
        {groups.map((group, index) => {
          const stage = view.content.plan.stages.find((item) => item.code === group.stage)
          const title = named && stage ? stageName(stage.name) : null
          return (
            <div key={index} className="tn-club-matches-group">
              {title && <span aria-hidden="true">{title}</span>}
              <ol aria-label={title ?? undefined}>
                {group.matches.map((match) => (
                  <MatchChip key={match.seriesId} view={view} match={match} />
                ))}
              </ol>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function MatchChip({ view, match }: { view: CompetitionView; match: SeasonMatch }) {
  const { text } = useStreamLocale()
  const other = match.otherId ? view.content.teams[match.otherId] : undefined
  const rival = other?.name || text("đối thủ chưa rõ", "an unknown team")
  const score = `${match.wins}–${match.losses}`
  const said =
    match.won === true
      ? text(`Thắng ${rival} ${score}`, `Beat ${rival} ${score}`)
      : match.won === false
        ? text(`Thua ${rival} ${score}`, `Lost to ${rival} ${score}`)
        : text(`Gặp ${rival} ${score}`, `Against ${rival} ${score}`)
  return (
    <li>
      <Tip label={said}>
        <Link
          className="tn-club-match"
          to={watchHref(match.seriesId)}
          data-result={match.won === true ? "won" : match.won === false ? "lost" : "open"}
          aria-label={said}
        >
          <StreamImage src={other?.logoUrl} darkSrc={other?.logoDarkUrl} logo name={other?.shortName || rival} />
          <b>{score}</b>
        </Link>
      </Tip>
    </li>
  )
}
