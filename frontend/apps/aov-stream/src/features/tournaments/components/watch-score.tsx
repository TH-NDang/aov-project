import { StreamImage } from "../../../components/stream-image"
import { TeamName } from "../../../components/team-name"
import type { Score, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import "./watch-score.css"

function Team({ match, team, won, need }: { match: WatchMatch; team: WatchTeam; won: number; need: number }) {
  const { name, logoUrl, logoDarkUrl } = match.teams[team]
  return (
    <span className="tn-room-club" data-team={team}>
      <StreamImage className="tn-room-logo" src={logoUrl} darkSrc={logoDarkUrl} logo name={name} />
      <span>
        <b title={name}>
          <TeamName wide={name} compact={shortName(match, team)} />
        </b>
        {need > 1 && (
          <span className="tn-room-pips" aria-hidden="true">
            {Array.from({ length: need }, (_, index) => (
              <i key={index} data-won={index < won || undefined} />
            ))}
          </span>
        )}
      </span>
    </span>
  )
}

/** Both teams around the games each has won, and how many each needed: the result, whatever the video has told. */
export function WatchScore({ match, score }: { match: WatchMatch; score: Score }) {
  const need = Math.floor(match.story.bestOf / 2) + 1
  return (
    <div className="tn-room-score">
      <Team match={match} team="A" won={score.A} need={need} />
      <span className="tn-room-points">
        <b>{score.A}</b>
        <i>–</i>
        <b>{score.B}</b>
      </span>
      <Team match={match} team="B" won={score.B} need={need} />
    </div>
  )
}
