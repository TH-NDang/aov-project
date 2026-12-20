import type { ReactNode } from "react"
import { BestOf } from "../../../components/abbr"
import { UpLink } from "../../../components/place-trail"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { scoreAfter } from "../../../lib/watch-place"
import type { WatchMatch } from "../../../lib/watch-types"
import { MvpFact } from "./competition-people"
import type { RoomFacts } from "./watch-facts"
import { WatchScore } from "./watch-score"
import { Tip } from "../../../components/stream-tip"
import "./watch-top.css"

/**
 * Over the video, what match it is: the way back up to its competition, both teams around the score as it is recorded,
 * then the best player of the match once it is named, its round and how many games it is; a broadcast that is on says
 * so. `ends` closes the line.
 */
export function WatchTop({ match, facts, ends }: { match: WatchMatch; facts: RoomFacts; ends?: ReactNode }) {
  const { text } = useStreamLocale()
  const { up, round, bestOf, mvp, honour } = facts
  const score = facts.score ?? scoreAfter(match, match.story.chapters.length)
  return (
    <div className="tn-room-top">
      <Tip label={up.name}>
        <UpLink className="tn-room-up" to={up.to}>
          <StreamIcon name="chevronLeft" size={20} />
          {up.mark && <span className="tn-room-mark">{up.mark}</span>}
          <span>{up.short || up.name}</span>
        </UpLink>
      </Tip>
      <WatchScore match={match} score={score} />
      <div className="tn-room-what">
        {match.live && <span className="tn-live tn-room-live">{text("Trực tiếp", "Live")}</span>}
        {facts.score && mvp && (
          <span className="tn-room-best">
            <MvpFact honour={honour} player={mvp} />
          </span>
        )}
        <p>
          {round && <span>{round}</span>}
          <span>
            <BestOf games={bestOf} />
          </span>
        </p>
        {ends}
      </div>
    </div>
  )
}
