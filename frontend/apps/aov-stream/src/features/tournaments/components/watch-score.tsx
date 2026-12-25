import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import type { Score, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import { Tip } from "../../../components/stream-tip"
import "./watch-score.css"

/** What became of a team in a match that is over: it won it, it lost it, or nothing is decided. */
type Fate = "WON" | "LOST" | null

function Team({ match, team, fate }: { match: WatchMatch; team: WatchTeam; fate: Fate }) {
  const { text } = useStreamLocale()
  const { name, logoUrl, logoDarkUrl } = match.teams[team]
  return (
    <span
      className="tn-room-club"
      data-team={team}
      data-won={fate === "WON" || undefined}
      data-lost={fate === "LOST" || undefined}
    >
      <StreamImage className="tn-room-logo" src={logoUrl} darkSrc={logoDarkUrl} logo name={name} />
      <Tip label={name} cut>
        <b>
          <TeamName team={{ name, shortName: shortName(match, team) }} bare />
          {fate === "WON" && <span className="sr-only">{text(", thắng trận", ", won the match")}</span>}
        </b>
      </Tip>
    </span>
  )
}

/**
 * Both teams around the games each has won: the result, whatever the video has told. Once one of them has won the match,
 * it shows as a result shows everywhere: the winner in full, its score green, the loser stepped back.
 */
export function WatchScore({ match, score }: { match: WatchMatch; score: Score }) {
  const need = Math.floor(match.story.bestOf / 2) + 1
  const decided = score.A !== score.B && (match.finished || Math.max(score.A, score.B) >= need)
  const winner: WatchTeam | null = decided ? (score.A > score.B ? "A" : "B") : null
  const fate = (team: WatchTeam): Fate => (winner ? (team === winner ? "WON" : "LOST") : null)
  return (
    <div className="tn-room-score">
      <Team match={match} team="A" fate={fate("A")} />
      <span className="tn-room-points">
        <b data-won={fate("A") === "WON" || undefined} data-lost={fate("A") === "LOST" || undefined}>
          {score.A}
        </b>
        <i>–</i>
        <b data-won={fate("B") === "WON" || undefined} data-lost={fate("B") === "LOST" || undefined}>
          {score.B}
        </b>
      </span>
      <Team match={match} team="B" fate={fate("B")} />
    </div>
  )
}
