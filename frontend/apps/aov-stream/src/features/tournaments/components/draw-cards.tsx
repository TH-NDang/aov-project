import type { CompetitionDraw, CompetitionView } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { videoIdOf } from "../../../lib/music-links"
import { Section } from "./section"
import { TeamPots } from "./team-pots"
import "./draw-cards.css"

const picture = (videoId: string) => `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`

/** One draw as a card: the video's picture, what was drawn and when, leading to the video. */
function DrawCard({ view, draw }: { view: CompetitionView; draw: CompetitionDraw }) {
  const { text, languageTag } = useStreamLocale()
  const video = videoIdOf(draw.url)
  const stage = view.content.plan.stages.find(({ code }) => code === draw.stageCode)
  const title = [stage && stageName(stage.name), draw.label].filter(Boolean).join(" · ")
  return (
    <a className="tn-draw" href={draw.url} target="_blank" rel="noreferrer">
      <span className="tn-draw-shot" data-video={video ? "" : undefined}>
        {video ? <img src={picture(video)} alt="" loading="lazy" /> : <StreamIcon name="shuffle" size={28} />}
        {video && (
          <span className="tn-draw-play">
            <StreamIcon name="play" size={16} />
          </span>
        )}
      </span>
      <span className="tn-draw-text">
        <small>
          <StreamIcon name="shuffle" size={14} />
          {text("Lễ bốc thăm", "Draw")}
          {draw.heldOn && ` · ${dayMonth(draw.heldOn, languageTag)}`}
        </small>
        <strong>{title || text("Bốc thăm chia cặp", "Draw of the pairings")}</strong>
        <span>
          {video ? text("Xem lại trên YouTube", "Watch on YouTube") : text("Mở trang", "Open the page")}
          <StreamIcon name="external" size={13} />
        </span>
      </span>
    </a>
  )
}

/** The draws a competition held, newest first, each a card leading to its video. */
export function DrawCards({ view }: { view: CompetitionView }) {
  const draws = [...(view.content.plan.draws ?? [])].sort((a, b) => (b.heldOn ?? "").localeCompare(a.heldOn ?? ""))
  if (!draws.length) return null
  return (
    <div className="tn-draws">
      {draws.map((draw, index) => (
        <DrawCard key={`${draw.url}:${index}`} view={view} draw={draw} />
      ))}
    </div>
  )
}

/** Whether a competition tells its draw: a video of it, or the pots its teams were drawn from. */
export const hasDraw = (view: CompetitionView) =>
  (view.content.plan.draws?.length ?? 0) > 0 || view.content.plan.entrants.some((entrant) => entrant.pool != null)

/** The draw of a competition: its videos, then its pots. */
export function DrawSection({ view, more }: { view: CompetitionView; more?: { label: string; open: () => void } }) {
  const { text } = useStreamLocale()
  if (!hasDraw(view)) return null
  return (
    <Section title={text("Bốc thăm", "Draw")} more={more}>
      <div className="tn-stack">
        <DrawCards view={view} />
        <TeamPots view={view} />
      </div>
    </Section>
  )
}
