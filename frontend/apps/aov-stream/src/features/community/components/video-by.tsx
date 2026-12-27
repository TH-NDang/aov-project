import type { ReactNode } from "react"
import { Link } from "react-router"
import type { FeedVideo } from "@aov/community-contracts"
import { OfficialName } from "../../../components/official-name"
import { StreamImage } from "../../../components/stream-image"
import "./video-by.css"

/**
 * Who published a video: the channel's picture and name, which open its page where it has one. `children` is the line
 * under the name.
 */
export function VideoBy({
  video,
  small = false,
  children,
}: {
  video: FeedVideo
  /** One line beside others of the same video, rather than its head. */
  small?: boolean
  children?: ReactNode
}) {
  const { name, avatarUrl, official, pageCode } = video.channel
  const words = (
    <>
      <StreamImage src={avatarUrl} name={name} className="vb-avatar" />
      <span className="vb-words">
        <strong>
          <OfficialName name={name} official={official ? "CHANNEL" : null} />
        </strong>
        {children && <small>{children}</small>}
      </span>
    </>
  )
  return pageCode ? (
    <Link className="vb" data-small={small || undefined} to={`/pages/${pageCode}`}>
      {words}
    </Link>
  ) : (
    <span className="vb" data-small={small || undefined}>
      {words}
    </span>
  )
}
