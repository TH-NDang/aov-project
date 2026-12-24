import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ApiError } from "./api-client"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"
import { entityPageQuery, useFollowedPages } from "./community-queries"
import { useCommunitySession } from "./stream-auth"

/** No published page stands for the team. */
const pageless = (error: unknown) => {
  if (error instanceof ApiError && error.status === 404) return null
  throw error
}

/**
 * The teams a signed-in reader follows, read at once for a list of teams, and the way to follow one. A team with a
 * published page is followed through that page, as on the page itself. `followed` is null for a guest and until it is
 * known.
 */
export function useTeamFollows() {
  const session = useCommunitySession()
  const client = useQueryClient()
  const signedIn = session.status === "authenticated"
  const pages = useFollowedPages()
  const entities = useQuery({
    queryKey: communityKeys.allEntityFollows(session.revision),
    queryFn: communityApi.allEntityFollows,
    enabled: signedIn,
    staleTime: 30_000,
  })
  const follow = useMutation({
    mutationFn: async ({ teamId, following }: { teamId: string; following: boolean }) => {
      const page = await client.fetchQuery(entityPageQuery("TEAM", teamId)).catch(pageless)
      if (page) await communityApi.follow(page.id, following)
      else await communityApi.followEntity("teams", teamId, following)
    },
    // What a reader follows stands higher in their feed.
    onSuccess: () =>
      Promise.all(
        [communityKeys.followAll, communityKeys.entityFollowAll, communityKeys.feedAll].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      ),
  })
  const followed =
    signedIn && pages.data && entities.data
      ? new Set([
          ...pages.data.items.flatMap((page) => (page.kind === "TEAM" && page.entityId ? [page.entityId] : [])),
          ...entities.data.flatMap((entity) => (entity.kind === "teams" ? [entity.id] : [])),
        ])
      : null
  return { followed, follow }
}
