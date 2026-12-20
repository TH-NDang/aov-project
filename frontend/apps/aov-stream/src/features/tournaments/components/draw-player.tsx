import { useEffect, useRef, useState } from "react"
import type { CompetitionDraw, CompetitionView } from "@aov/community-contracts"
import { secondsClock, videoStart } from "@aov/community-contracts/draw-links"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { videoIdOf } from "../../../lib/music-links"
import { Tip } from "../../../components/stream-tip"
import "./draw-player.css"

/** YouTube's privacy-enhanced player for a draw, from where the draw starts, playing at once since it was pressed. */
const playerOf = (videoId: string, start: number | null) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0${start ? `&start=${start}` : ""}`

/** What a draw is called: its stage and its short name, such as "Swiss stage, Round 2". */
export function drawTitle(view: CompetitionView, draw: CompetitionDraw) {
  const stage = view.content.plan.stages.find(({ code }) => code === draw.stageCode)
  return [stage && stageName(stage.name), draw.label].filter(Boolean).join(", ")
}

/** Whether a draw's link is a video that plays on the page; any other page opens in its own tab. */
export const playsHere = (draw: CompetitionDraw) => videoIdOf(draw.url) != null

/**
 * The organizer's draw played on the page itself, from where the draw starts in the video, in a dialog (a sheet on a
 * phone); its day and a way to YouTube under it, for whoever wants the whole show there.
 */
export function DrawPlayer({
  view,
  draw,
  onClose,
}: {
  view: CompetitionView
  draw: CompetitionDraw | null
  onClose: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const frame = useRef<HTMLIFrameElement>(null)
  const video = draw && videoIdOf(draw.url)
  const start = draw && videoStart(draw.url)
  useEffect(() => frame.current?.focus(), [video])
  return (
    <Dialog open={!!draw && !!video} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="tn-drawplayer" showCloseButton={false} aria-describedby={undefined}>
        {draw && video && (
          <>
            <header className="tn-drawplayer-head">
              <StreamIcon name="shuffle" size={16} />
              <DialogTitle>{drawTitle(view, draw) || text("Bốc thăm chia cặp", "Draw of the pairings")}</DialogTitle>
              <DialogClose asChild>
                <button type="button" className="hub-icon-button" aria-label={text("Đóng", "Close")}>
                  <StreamIcon name="close" size={18} />
                </button>
              </DialogClose>
            </header>
            <div className="tn-drawplayer-frame">
              <iframe
                ref={frame}
                src={playerOf(video, start)}
                title={drawTitle(view, draw) || text("Video bốc thăm", "Draw video")}
                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <footer className="tn-drawplayer-foot">
              <span>
                {draw.heldOn && <time dateTime={draw.heldOn}>{dayMonth(draw.heldOn, languageTag)}</time>}
                {start != null && (
                  <span>{text(`Bắt đầu ở ${secondsClock(start)}`, `From ${secondsClock(start)}`)}</span>
                )}
              </span>
              <a href={draw.url} target="_blank" rel="noreferrer">
                {text("Mở trên YouTube", "Open on YouTube")}
                <StreamIcon name="external" size={13} />
              </a>
            </footer>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/**
 * The mark of a round whose pairings were drawn on video, beside its name: pressing it plays the draw on the page; a
 * draw that is a page rather than a video opens that page.
 */
export function DrawMark({ view, draw, round }: { view: CompetitionView; draw: CompetitionDraw; round: number }) {
  const { text } = useStreamLocale()
  const [open, setOpen] = useState(false)
  const label = text(`Xem video bốc thăm lượt ${round}`, `Watch the draw of round ${round}`)
  if (!playsHere(draw))
    return (
      <Tip label={label}>
        <a className="tn-drawmark" href={draw.url} target="_blank" rel="noreferrer" aria-label={label}>
          <StreamIcon name="external" size={12} />
          {text("Bốc thăm", "Draw")}
        </a>
      </Tip>
    )
  return (
    <>
      <Tip label={label}>
        <button type="button" className="tn-drawmark" aria-label={label} onClick={() => setOpen(true)}>
          <StreamIcon name="play" size={12} />
          {text("Bốc thăm", "Draw")}
        </button>
      </Tip>
      <DrawPlayer view={view} draw={open ? draw : null} onClose={() => setOpen(false)} />
    </>
  )
}
