import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { FollowKind } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { communityApi } from "../lib/community-api"
import { communityKeys } from "../lib/community-keys"
import { useCommunitySession } from "../lib/stream-auth"
import { useSignedInAction } from "./community-signin"
import { FollowPlus } from "./follow-plus"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"

/**
 * Whether the reader follows a competition, team, player or person that has no page, and how many accounts do
 * (spec 04, follows). A guest reads the count alone.
 */
export function useEntityFollow(kind: FollowKind, id: string) {
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  return useQuery({
    queryKey: communityKeys.entityFollow(kind, id, signedIn ? session.revision : 0),
    queryFn: () => communityApi.entityFollow(kind, id, signedIn),
    enabled: !!id,
    staleTime: 60_000,
  })
}

/**
 * Follow for a competition, team, player or person without a page, drawn as the pages draw it: "Follow" on a
 * computer, a small flat plus on a phone. A guest is asked to sign in first.
 */
export function EntityFollowButton({ kind, id, name }: { kind: FollowKind; id: string; name: string }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const signedIn = useSignedInAction()
  const client = useQueryClient()
  const state = useEntityFollow(kind, id)
  const follow = useMutation({
    mutationFn: (following: boolean) => communityApi.followEntity(kind, id, following),
    onSuccess: () => client.invalidateQueries({ queryKey: communityKeys.entityFollowAll }),
  })
  const following = state.data?.following === true
  const toggle = (next: boolean) =>
    signedIn(text(`Đăng nhập để theo dõi ${name}.`, `Sign in to follow ${name}.`), () => follow.mutate(next))
  if (compact) return <FollowPlus name={name} following={following} busy={follow.isPending} onToggle={toggle} />
  return (
    <button
      type="button"
      className={following ? "cp-button" : "cp-button cp-primary"}
      aria-pressed={following}
      disabled={follow.isPending}
      onClick={() => toggle(!following)}
    >
      <StreamIcon name={following ? "check" : "plus"} size={16} />
      {following ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}
    </button>
  )
}
