import { useEffect, useRef } from "react"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import "./short-player.css"

/** YouTube's privacy-enhanced player for a Short, playing at once since it was pressed. */
const playerOf = (videoId: string) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&playsinline=1`
const shortUrl = (videoId: string) => `https://www.youtube.com/shorts/${encodeURIComponent(videoId)}`

/**
 * A Short of the organizer's own channel played on the page itself, in a dialog (a sheet on a phone) as tall as the
 * Short; what it shows is its title, and a way to YouTube under it.
 */
export function ShortPlayer({
  videoId,
  title,
  onClose,
}: {
  videoId: string | null
  title: string
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => frame.current?.focus(), [videoId])
  return (
    <Dialog open={!!videoId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="tn-shortplayer" showCloseButton={false} aria-describedby={undefined}>
        {videoId && (
          <>
            <header className="tn-shortplayer-head">
              <StreamIcon name="star" size={15} />
              <DialogTitle>{title}</DialogTitle>
              <DialogClose asChild>
                <button type="button" className="hub-icon-button" aria-label={text("Đóng", "Close")}>
                  <StreamIcon name="close" size={18} />
                </button>
              </DialogClose>
            </header>
            <div className="tn-shortplayer-frame">
              <iframe
                ref={frame}
                src={playerOf(videoId)}
                title={title}
                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <footer className="tn-shortplayer-foot">
              <a href={shortUrl(videoId)} target="_blank" rel="noreferrer">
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
