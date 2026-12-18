import { Fragment } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { seasonMatches, type SeasonMatch } from "../../../lib/club-model"
import { stageName } from "../../../lib/match-labels"
import type { TeamRecord } from "../../../lib/team-draft-model"
import { watchHref } from "../../../lib/watch-routes"
import "./club-matches.css"

/**
 * The matches of a team's season, the latest first, one chip each: the other team's logo, the games each side won and
 * the result in a word, in the colours results have everywhere. A chip opens its match, and the name of a stage stands
 * before its matches. The row slides sideways under the thumb.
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
      <ol>
        {groups.map((group, index) => {
          const stage = view.content.plan.stages.find((item) => item.code === group.stage)
          return (
            <Fragment key={index}>
              {named && stage && (
                <li className="tn-club-matches-stage" aria-hidden="true">
                  {stageName(stage.name)}
                </li>
              )}
              {group.matches.map((match) => (
                <MatchChip key={match.seriesId} view={view} match={match} />
              ))}
            </Fragment>
          )
        })}
      </ol>
    </section>
  )
}

function MatchChip({ view, match }: { view: CompetitionView; match: SeasonMatch }) {
  const { text } = useStreamLocale()
  const other = match.otherId ? view.content.teams[match.otherId] : undefined
  const rival = other?.name || text("đối thủ chưa rõ", "an unknown team")
  const score = `${match.wins}–${match.losses}`
  const [word, said] =
    match.won === true
      ? [text("Thắng", "Won"), text(`Thắng ${rival} ${score}`, `Beat ${rival} ${score}`)]
      : match.won === false
        ? [text("Thua", "Lost"), text(`Thua ${rival} ${score}`, `Lost to ${rival} ${score}`)]
        : [text("Chưa rõ", "Open"), text(`Gặp ${rival} ${score}`, `Against ${rival} ${score}`)]
  return (
    <li>
      <Link
        className="tn-club-match"
        to={watchHref(match.seriesId)}
        data-result={match.won === true ? "won" : match.won === false ? "lost" : "open"}
        aria-label={said}
      >
        <StreamImage src={other?.logoUrl} darkSrc={other?.logoDarkUrl} logo name={other?.shortName || rival} />
        <b>{score}</b>
        <small>{word}</small>
      </Link>
    </li>
  )
}
