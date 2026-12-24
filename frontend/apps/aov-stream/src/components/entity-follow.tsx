import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { FollowKind } from "@aov/community-contracts"
import { communityApi } from "../lib/community-api"
import { communityKeys } from "../lib/community-keys"
import { useCommunitySession } from "../lib/stream-auth"
import { useSignedInAction } from "./community-signin"
import { FollowButton } from "./follow-button"
import { useStreamLocale } from "./stream-locale"

/**
 * Whether the reader follows a competition, team, player or hero, or a person that has no page, and how many accounts
 * do (spec 04, follows). A guest reads the count alone.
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
 * Follow for a competition, team, player or hero, or a person without a page, drawn as the pages draw it. A guest is
 * asked to sign in first.
 */
export function EntityFollowButton({
  kind,
  id,
  name,
  worded,
}: {
  kind: FollowKind
  id: string
  name: string
  worded?: boolean
}) {
  const { text } = useStreamLocale()
  const signedIn = useSignedInAction()
  const client = useQueryClient()
  const state = useEntityFollow(kind, id)
  const follow = useMutation({
    mutationFn: (following: boolean) => communityApi.followEntity(kind, id, following),
    // What a reader follows stands higher in their feed.
    onSuccess: () =>
      Promise.all(
        [communityKeys.entityFollowAll, communityKeys.feedAll].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      ),
  })
  return (
    <FollowButton
      name={name}
      following={state.data?.following === true}
      busy={follow.isPending}
      worded={worded}
      onToggle={(next) =>
        signedIn(text(`Đăng nhập để theo dõi ${name}.`, `Sign in to follow ${name}.`), () => follow.mutate(next))
      }
    />
  )
}
