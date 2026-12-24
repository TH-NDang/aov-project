import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { ApiError } from "../../../lib/api-client"
import { watchUrl } from "../model/channel-model"

/**
 * A video that does not open. One that is not among those of the site's channels leads back to the feed; one that could
 * not be read can be asked for again. Either may still play on YouTube.
 */
export function VideoGone({ id, error, onRetry }: { id: string; error: Error; onRetry: () => void }) {
  const { text } = useStreamLocale()
  const missing = error instanceof ApiError && error.status === 404
  return (
    <div className="hub-state" role="alert">
      <h1>{text("Không mở được video này", "This video could not be opened")}</h1>
      <p>
        {missing ? text("Video có thể đã bị gỡ khỏi kênh.", "It may have been taken off its channel.") : error.message}
      </p>
      {missing ? (
        <Link className="cp-button cp-primary" to="/">
          {text("Về bảng tin", "Back to the feed")}
        </Link>
      ) : (
        <button type="button" className="cp-button cp-primary" onClick={onRetry}>
          {text("Thử lại", "Retry")}
        </button>
      )}
      {/^[\w-]{11}$/.test(id) && (
        <a className="cp-button" href={watchUrl(id)} target="_blank" rel="noreferrer">
          {text("Xem trên YouTube", "Watch on YouTube")}
          <StreamIcon name="external" size={14} />
        </a>
      )}
    </div>
  )
}
