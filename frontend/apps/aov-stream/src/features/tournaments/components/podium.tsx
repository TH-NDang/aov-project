import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { TeamName } from "../../../components/team-name"
import { useStreamLocale } from "../../../components/stream-locale"
import type { ChampionTeam } from "../../../lib/champion-model"
import { matchWinner } from "../../../lib/competition-model"
import { competitionMatchHref, type CompetitionMatch } from "../../../lib/match-model"
import { matchRound } from "../../../lib/match-schedule"
import { competitionPodium, type PodiumPlace } from "../../../lib/podium"
import { Tip } from "../../../components/stream-tip"
import { ChampionPath } from "./champion-path"
import "./podium.css"

/** A team's name, linked to its page; in a list on a phone, its short name. */
function named(team: ChampionTeam, listed = false) {
  const name = listed && team.shortName ? <TeamName wide={team.name} compact={team.shortName} /> : team.name
  return team.id ? (
    <EntityPageLink kind="TEAM" id={team.id} name={team.name}>
      {name}
    </EntityPageLink>
  ) : (
    name
  )
}

/** The last match the champion won against the runner-up: the final, to watch again. */
function finalOf(matches: CompetitionMatch[], winner: ChampionTeam, runnerUp: ChampionTeam | null) {
  if (!winner.id || !runnerUp?.id) return null
  const pair = new Set([winner.id, runnerUp.id])
  return (
    matches
      .filter((entry) => {
        const ids = [entry.result?.teamAId, entry.result?.teamBId]
        return matchWinner(entry) != null && ids.every((id) => id && pair.has(id))
      })
      .sort((a, b) => Date.parse(a.match.scheduledAt || "") - Date.parse(b.match.scheduledAt || ""))
      .at(-1) ?? null
  )
}

/** A team under the champion: its medal or its place, its logo, and where it ended. */
function Place({ line }: { line: PodiumPlace }) {
  const { text, languageTag } = useStreamLocale()
  const round = line.out && matchRound(line.out, languageTag)
  return (
    <li>
      <RankBadge place={line.place} size={30} />
      <EntityPicture kind="TEAM" id={line.team.id}>
        <StreamImage src={line.team.logoUrl} darkSrc={line.team.logoDarkUrl} logo name={line.team.name} />
      </EntityPicture>
      <span>
        <Tip label={line.team.name} cut>
          <strong>{named(line.team, true)}</strong>
        </Tip>
        <small>
          {line.place === 2
            ? text("Á quân", "Runner-up")
            : round
              ? text(`Dừng ở ${round}`, `Out in ${round}`)
              : text(`Hạng ${line.place}`, `Place ${line.place}`)}
        </small>
      </span>
    </li>
  )
}

/**
 * The end of a finished competition, where its overview starts: the champion on a lit card with the final to watch
 * again, and the teams under it in their places.
 */
export function Podium({ view, matches }: { view: CompetitionView; matches: CompetitionMatch[] }) {
  const { text } = useStreamLocale()
  const podium = competitionPodium(view)
  if (!podium) return null
  const { winner, runnerUp, score } = podium.champion
  const final = finalOf(matches, winner, runnerUp)
  return (
    <section
      className="tn-podium"
      aria-label={text("Kết quả chung cuộc", "Final result")}
      data-toc={text("Kết quả", "Result")}
    >
      <div className="tn-podium-champion">
        <span className="tn-podium-crest">
          <EntityPicture kind="TEAM" id={winner.id}>
            <StreamImage src={winner.logoUrl} darkSrc={winner.logoDarkUrl} logo name={winner.name} />
          </EntityPicture>
        </span>
        <div>
          <span className="tn-podium-title">
            <StreamIcon name="trophy" size={16} />
            {text("Vô địch", "Champion")}
          </span>
          <strong>{named(winner)}</strong>
          {runnerUp && (
            <p>
              {score
                ? text(
                    `Thắng ${runnerUp.name} ${score} ở trận cuối`,
                    `Beat ${runnerUp.name} ${score} in the last match`,
                  )
                : text(`Á quân: ${runnerUp.name}`, `Runner-up: ${runnerUp.name}`)}
            </p>
          )}
          {final && (
            <Link className="tn-podium-watch" to={competitionMatchHref(view.id, final.match.key)}>
              <StreamIcon name="play" size={16} />
              {text("Xem lại trận cuối", "Watch the last match again")}
            </Link>
          )}
        </div>
      </div>
      {podium.places.length > 0 && (
        <ol className="tn-podium-places">
          {podium.places.map((line) => (
            <Place key={line.place} line={line} />
          ))}
        </ol>
      )}
      {winner.id && <ChampionPath view={view} matches={matches} teamId={winner.id} />}
    </section>
  )
}
