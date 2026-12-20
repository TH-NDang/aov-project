import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./follow-plus.css"

/**
 * Follow as a small flat mark, a plus or a tick, as the head of a page shows it on a phone: low enough that the name
 * stays right under the picture.
 */
export function FollowPlus({
  name,
  following,
  busy = false,
  onToggle,
}: {
  name: string
  following: boolean
  busy?: boolean
  onToggle: (next: boolean) => void
}) {
  const { text } = useStreamLocale()
  return (
    <Tip label={following ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}>
      <button
        type="button"
        className="follow-plus"
        aria-pressed={following}
        aria-label={
          following
            ? text(`Đang theo dõi ${name}. Bấm để bỏ theo dõi`, `Following ${name}. Press to unfollow`)
            : text(`Theo dõi ${name}`, `Follow ${name}`)
        }
        disabled={busy}
        onClick={() => onToggle(!following)}
      >
        <StreamIcon name={following ? "check" : "plus"} size={18} />
      </button>
    </Tip>
  )
}
