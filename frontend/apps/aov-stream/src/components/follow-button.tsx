import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { FollowPlus } from "./follow-plus"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"

/**
 * Follow in the head of a page: "Follow" on a computer, a small flat plus on a phone, or the word there too where the
 * head has room for it (`worded`).
 */
export function FollowButton({
  name,
  following,
  busy,
  worded = false,
  onToggle,
}: {
  name: string
  following: boolean
  busy: boolean
  worded?: boolean
  onToggle: (next: boolean) => void
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  if (compact && !worded) return <FollowPlus name={name} following={following} busy={busy} onToggle={onToggle} />
  return (
    <button
      type="button"
      className={following ? "cp-button" : "cp-button cp-primary"}
      aria-pressed={following}
      disabled={busy}
      onClick={() => onToggle(!following)}
    >
      <StreamIcon name={following ? "check" : "plus"} size={16} />
      {following ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}
    </button>
  )
}
