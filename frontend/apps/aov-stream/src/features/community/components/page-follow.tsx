import { useQuery } from "@tanstack/react-query"
import { useSignedInAction } from "../../../components/community-signin"
import { FollowButton } from "../../../components/follow-button"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowPage } from "../../../lib/community-queries"
import { useCommunitySession } from "../../../lib/stream-auth"

/**
 * Follow for a published page where nothing else of the page is at hand, such as in the head of a circuit or under a
 * video of its channel. A guest is asked to sign in first.
 */
export function PageFollowButton({ id, name, worded }: { id: string; name: string; worded?: boolean }) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const signedIn = useSignedInAction()
  const authenticated = session.status === "authenticated"
  const viewer = useQuery({
    queryKey: communityKeys.viewer(session.revision, id),
    queryFn: () => communityApi.viewer(id),
    enabled: authenticated,
  })
  const follow = useFollowPage()
  return (
    <FollowButton
      name={name}
      following={authenticated && !!viewer.data?.following}
      busy={follow.isPending || (authenticated && !viewer.data)}
      worded={worded}
      onToggle={(next) =>
        signedIn(text(`Đăng nhập để theo dõi ${name}.`, `Sign in to follow ${name}.`), () =>
          follow.mutate({ pageId: id, following: next }),
        )
      }
    />
  )
}
