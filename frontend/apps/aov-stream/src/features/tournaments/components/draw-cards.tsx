import { useState } from "react"
import type { CompetitionDraw, CompetitionView } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { dayMonth } from "../../../lib/match-time"
import { videoIdOf } from "../../../lib/music-links"
import { drawTitle, DrawPlayer } from "./draw-player"
import { hasPots, TeamPots } from "./team-pots"
import "./draw-cards.css"

const picture = (videoId: string) => `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`

/**
 * One draw: the video's picture with its day on it and what was drawn under it. Pressing it plays the draw on the page;
 * a draw that is a page rather than a video opens that page.
 */
function DrawVideo({ view, draw }: { view: CompetitionView; draw: CompetitionDraw }) {
  const { text, languageTag } = useStreamLocale()
  const [open, setOpen] = useState(false)
  const video = videoIdOf(draw.url)
  const title = drawTitle(view, draw)
  const body = (
    <>
      <span className="tn-draw-shot">
        {video ? <img src={picture(video)} alt="" loading="lazy" /> : <StreamIcon name="shuffle" size={28} />}
        <span className="tn-draw-play">
          <StreamIcon name={video ? "play" : "external"} size={16} />
        </span>
        {draw.heldOn && <time dateTime={draw.heldOn}>{dayMonth(draw.heldOn, languageTag)}</time>}
      </span>
      <span className="tn-draw-text">
        <strong>{title || text("Bốc thăm chia cặp", "Draw of the pairings")}</strong>
        <small>
          {video ? text("Xem ngay tại đây", "Watch it here") : text("Mở trang", "Open the page")}
          {!video && <StreamIcon name="external" size={13} />}
        </small>
      </span>
    </>
  )
  if (!video)
    return (
      <a className="tn-draw" href={draw.url} target="_blank" rel="noreferrer">
        {body}
      </a>
    )
  return (
    <>
      <button type="button" className="tn-draw" onClick={() => setOpen(true)}>
        {body}
      </button>
      <DrawPlayer view={view} draw={open ? draw : null} onClose={() => setOpen(false)} />
    </>
  )
}

/** Whether a competition tells its draw: a video of it, or the pots its teams were drawn from. */
export const hasDraw = (view: CompetitionView) => (view.content.plan.draws?.length ?? 0) > 0 || hasPots(view)

/**
 * The draw beside the schedule it made: the organizer's draw show, newest first, then the pots the teams were drawn
 * from. One card, so the schedule reads as the month on one side and how its pairings came about on the other.
 */
export function DrawBoard({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  if (!hasDraw(view)) return null
  const draws = [...(view.content.plan.draws ?? [])].sort((a, b) => (b.heldOn ?? "").localeCompare(a.heldOn ?? ""))
  return (
    <section className="tn-drawboard" aria-labelledby="tn-drawboard-title">
      <h3 id="tn-drawboard-title">
        <StreamIcon name="shuffle" size={16} />
        {text("Bốc thăm", "Draw")}
      </h3>
      {draws.map((draw, index) => (
        <DrawVideo key={`${draw.url}:${index}`} view={view} draw={draw} />
      ))}
      <TeamPots view={view} />
    </section>
  )
}
