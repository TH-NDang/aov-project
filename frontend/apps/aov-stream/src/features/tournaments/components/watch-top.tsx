import type { ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { BestOf } from "../../../components/abbr"
import { PhoneBack, UpLink } from "../../../components/place-trail"
import { useStreamLocale } from "../../../components/stream-locale"
import { scoreAfter } from "../../../lib/watch-place"
import type { WatchMatch } from "../../../lib/watch-types"
import { MvpFact } from "./competition-people"
import type { RoomFacts } from "./watch-facts"
import { WatchScore } from "./watch-score"
import { Tip } from "../../../components/stream-tip"
import "./watch-top.css"

/**
 * Over the video, what match it is: its competition, led by "‹" on a phone, both teams around the score as it is recorded,
 * then the best player of the match once it is named, its round and how many games it is; a broadcast that is on says
 * so. `ends` closes the line.
 */
export function WatchTop({ match, facts, ends }: { match: WatchMatch; facts: RoomFacts; ends?: ReactNode }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { up, round, bestOf, mvp, honour } = facts
  const score = facts.score ?? scoreAfter(match, match.story.chapters.length)
  return (
    <div className="tn-room-top">
      <div className="tn-room-lead">
        {compact && <PhoneBack up={up} className="tn-room-back" />}
        <Tip label={up.name}>
          <UpLink className="tn-room-up" to={up.to}>
            {up.mark && <span className="tn-room-mark">{up.mark}</span>}
            <span>{up.short || up.name}</span>
          </UpLink>
        </Tip>
      </div>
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
