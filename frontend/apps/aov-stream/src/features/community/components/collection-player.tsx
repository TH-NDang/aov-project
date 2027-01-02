import { useEffect } from "react"
import type { CollectionItem } from "@aov/community-contracts"
import { music } from "../../../components/music-session"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { watch } from "../../../components/watch-session"
import { playerSource, videoEmbed } from "../../../lib/post-media-model"
import { CollectionSheet } from "./collection-sheet"
import "./collection-player.css"

/** The linked videos of a collection one after another, played over the page; `at` is the one on. */
export function CollectionPlayer({
  videos,
  at,
  onGo,
  onClose,
}: {
  videos: CollectionItem[]
  at: number
  onGo: (at: number) => void
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  // Nothing else of the site sounds over it.
  useEffect(() => {
    watch.pause()
    music.yieldTo()
  }, [])
  const video = videos[at]
  const embed = video?.url ? videoEmbed(video.url) : null
  if (!video || embed?.kind !== "youtube") return null
  return (
    <CollectionSheet open onClose={onClose} title={video.caption || text("Video", "Video")} wide>
      <div className="cl-player">
        <iframe
          key={video.id}
          src={playerSource(embed, false)}
          title={video.caption || text("Video trong bộ sưu tập", "Video of the collection")}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      <div className="cl-player-tools">
        {videos.length > 1 && (
          <div className="cl-player-steps">
            <button
              type="button"
              className="hub-icon-button"
              aria-label={text("Video trước", "Previous video")}
              disabled={at === 0}
              onClick={() => onGo(at - 1)}
            >
              <StreamIcon name="skipBack" size={18} />
            </button>
            <span aria-live="polite">
              {at + 1} / {videos.length}
            </span>
            <button
              type="button"
              className="hub-icon-button"
              aria-label={text("Video sau", "Next video")}
              disabled={at === videos.length - 1}
              onClick={() => onGo(at + 1)}
            >
              <StreamIcon name="skip" size={18} />
            </button>
          </div>
        )}
        <a className="cp-button cp-quiet cl-player-away" href={video.url!} target="_blank" rel="noreferrer">
          {text("Mở trên YouTube", "Open on YouTube")}
          <StreamIcon name="external" size={14} />
        </a>
      </div>
    </CollectionSheet>
  )
}
