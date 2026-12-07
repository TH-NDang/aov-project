import { WikiIcon } from "../wiki-icon"
import "./art-video-card.css"

/**
 * A video laid on a picture: its still in a thin gold frame with a gold play mark, then a line saying what it is and,
 * when given, a link to more. The hero spotlight on the hero's artwork and the skin's video on the skin share it; the
 * page that places it sets where with `className`.
 */
export function ArtVideoCard({
  className,
  still,
  label,
  title,
  onPlay,
  more,
  small,
}: {
  className?: string
  still: string | null
  /** What the video is, written under the still. */
  label: string
  /** The video's own title, which names the play button with the label. */
  title: string
  onPlay: () => void
  more?: { label: string; onClick: () => void }
  /** The phone's size: a smaller play mark and a lighter line. */
  small?: boolean
}) {
  return (
    <div
      className={className ? `wiki-art-video ${className}` : "wiki-art-video"}
      data-size={small ? "small" : undefined}
    >
      <button type="button" className="wiki-art-video-still" aria-label={`${label}: ${title}`} onClick={onPlay}>
        {still && <img src={still} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />}
        <span className="wiki-art-video-play" aria-hidden="true">
          <WikiIcon name="play" size={small ? 14 : 18} />
        </span>
      </button>
      <span className="wiki-art-video-foot">
        <span className="wiki-art-video-label">{label}</span>
        {more && (
          <button type="button" className="wiki-art-video-more" onClick={more.onClick}>
            {more.label}
            <WikiIcon name="chevronRight" size={14} />
          </button>
        )}
      </span>
    </div>
  )
}
