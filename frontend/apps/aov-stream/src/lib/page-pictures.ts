import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, YouTubeChannel } from "@aov/community-contracts"
import { lendingChannel } from "./channel-links"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"
import { keyBatcher } from "./key-batch"

/** Pages whose channels one request asks for; the service takes at most 100. */
const CHANNELS_PER_REQUEST = 100

const loadChannel = keyBatcher<YouTubeChannel>(async (pageIds) => {
  const { items } = await communityApi.youtubeChannels(pageIds)
  return new Map(items.flatMap(({ pageId, channel }) => (channel ? [[pageId, channel] as const] : [])))
}, CHANNELS_PER_REQUEST)

/**
 * The picture and cover of a page wherever it is listed: its own, and for those it has none of, its YouTube channel's,
 * as on the page itself. The channels every page of a screen needs go out in one request, and each is kept as the
 * channel panel's own answer. A cover is only asked for with `cover`, by the places that draw one. `pending` while a
 * missing picture may still come from the channel.
 */
export function usePagePictures(profile: CommunityProfile | null | undefined, { cover = false } = {}) {
  const content = profile?.content
  const link = lendingChannel(profile, cover)
  const channel = useQuery({
    queryKey: communityKeys.youtubeChannel(profile?.id ?? "", link?.url ?? ""),
    queryFn: async () => {
      const found = await loadChannel(profile!.id)
      if (!found) throw new Error("The page's YouTube channel could not be read.")
      return found
    },
    enabled: !!link,
    staleTime: 5 * 60_000,
    retry: false,
  })
  const borrowed = link ? channel.data : undefined
  return {
    avatarUrl: content?.avatarUrl || borrowed?.avatarUrl || null,
    coverUrl: content?.coverUrl || borrowed?.bannerUrl || null,
    pending: !!link && channel.isPending,
  }
}
