import type { CommunityProfile } from "@aov/community-contracts"
import { useSignedInAction } from "../../../components/community-signin"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { useFollowedIds, useFollowPage } from "../../../lib/community-queries"

/** Follow or stop following; a visitor is asked to sign in first. */
export function FollowChip({
  profile,
  compact = false,
  overPicture = false,
}: {
  profile: CommunityProfile
  compact?: boolean
  overPicture?: boolean
}) {
  const { text } = useStreamLocale()
  const following = useFollowedIds()
  const follow = useFollowPage()
  const signedIn = useSignedInAction()
  const name = profile.content?.name || profile.code
  const followed = following?.has(profile.id) ?? false
  const state = followed ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")
  const button = (
    <button
      type="button"
      className={`cp-follow-chip${followed ? "" : " cp-follow-primary"}${compact ? " cp-follow-icon" : ""}`}
      data-over-picture={overPicture || undefined}
      aria-pressed={followed}
      aria-label={text(`Theo dõi ${name}`, `Follow ${name}`)}
      disabled={follow.isPending}
      onClick={() =>
        signedIn(text("Đăng nhập để theo dõi trang.", "Sign in to follow pages."), () =>
          follow.mutate({ pageId: profile.id, following: !followed }),
        )
      }
    >
      <StreamIcon name={followed ? "check" : "plus"} size={14} />
      {!compact && <span className="cp-follow-label">{state}</span>}
    </button>
  )
  // A bare sign says in words what it does when pointed at.
  return compact ? <Tip label={state}>{button}</Tip> : button
}
