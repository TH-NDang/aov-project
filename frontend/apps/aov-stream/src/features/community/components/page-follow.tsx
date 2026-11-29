import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useSignedInAction } from "../../../components/community-signin"
import { FollowPlus } from "../../../components/follow-plus"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowPage } from "../../../lib/community-queries"
import { useCommunitySession } from "../../../lib/stream-auth"

/**
 * Follow for a published page that needs nothing else from its head, such as a circuit: "Follow" on a computer, a small
 * flat plus on a phone. A guest is asked to sign in first.
 */
export function PageFollowButton({ profile }: { profile: CommunityProfile }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const session = useCommunitySession()
  const signedIn = useSignedInAction()
  const authenticated = session.status === "authenticated"
  const viewer = useQuery({
    queryKey: communityKeys.viewer(session.revision, profile.id),
    queryFn: () => communityApi.viewer(profile.id),
    enabled: authenticated,
  })
  const follow = useFollowPage()
  const name = profile.content?.name || profile.code
  const following = authenticated && !!viewer.data?.following
  const busy = follow.isPending || (authenticated && !viewer.data)
  const toggle = (next: boolean) =>
    signedIn(text(`Đăng nhập để theo dõi ${name}.`, `Sign in to follow ${name}.`), () =>
      follow.mutate({ pageId: profile.id, following: next }),
    )
  if (compact) return <FollowPlus name={name} following={following} busy={busy} onToggle={toggle} />
  return (
    <button
      type="button"
      className={following ? "cp-button" : "cp-button cp-primary"}
      aria-pressed={following}
      disabled={busy}
      onClick={() => toggle(!following)}
    >
      <StreamIcon name={following ? "check" : "plus"} size={16} />
      {following ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}
    </button>
  )
}
