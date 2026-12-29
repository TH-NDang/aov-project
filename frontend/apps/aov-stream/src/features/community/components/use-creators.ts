import { useMemo } from "react"
import { useQueries, useQueryClient } from "@tanstack/react-query"
import type { CommunityProfile, ProfileLink, YouTubeChannel } from "@aov/community-contracts"
import { channelLinkOf } from "../../../lib/channel-links"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"

/** Pages whose channels one list request asks for; the service takes at most 100. */
const LIST_SIZE = 100
/**
 * Channels read one by one at a time, when the service cannot answer a list (an older service), so a first visit does
 * not ask it for all of them at once.
 */
const AT_ONCE = 6

let running = 0
const waiting: (() => void)[] = []
/** Runs a request when one of the few places is free; a finished request hands its place to the next. */
function inTurn<T>(request: () => Promise<T>): Promise<T> {
  const start =
    running < AT_ONCE ? (running++, Promise.resolve()) : new Promise<void>((resolve) => waiting.push(resolve))
  return start.then(request).finally(() => {
    const next = waiting.shift()
    if (next) next()
    else running--
  })
}

export type Creator = { page: CommunityProfile; link: ProfileLink | null; channel?: YouTubeChannel; failed: boolean }

/**
 * The creators' pages with their YouTube channels. One request asks the service for all of them, and each channel it
 * answers is kept as the channel panel's own answer, so opening a panel needs no wait. When the list cannot be asked
 * for, the channels are read one by one, a few at a time. Under the name `kept` the browser keeps the answer for the
 * next visit.
 */
export function useCreators(pages: CommunityProfile[], kept?: string) {
  const queryClient = useQueryClient()
  const listed = useMemo(() => pages.map((page) => ({ page, link: channelLinkOf(page) })), [pages])
  const parts = useMemo(() => {
    const ids = listed.filter(({ link }) => link).map(({ page }) => page.id)
    return Array.from({ length: Math.ceil(ids.length / LIST_SIZE) }, (_, at) =>
      ids.slice(at * LIST_SIZE, (at + 1) * LIST_SIZE),
    )
  }, [listed])
  const lists = useQueries({
    queries: parts.map((ids, at) => ({
      queryKey: communityKeys.youtubeChannels(ids),
      queryFn: async () => {
        const answer = await communityApi.youtubeChannels(ids)
        for (const { pageId, url, channel } of answer.items)
          if (channel) queryClient.setQueryData(communityKeys.youtubeChannel(pageId, url), channel)
        return answer
      },
      staleTime: 5 * 60_000,
      retry: false,
      meta: kept ? { storedAnswer: `stream-${kept}-${at}@1` } : undefined,
    })),
  })
  const oneByOne = lists.some((list) => list.isError)
  const answers = new Map(lists.flatMap((list) => list.data?.items ?? []).map((item) => [item.pageId, item]))
  const listsDone = lists.every((list) => list.isSuccess)
  const channels = useQueries({
    queries: listed.map(({ page, link }) => ({
      queryKey: communityKeys.youtubeChannel(page.id, link?.url ?? ""),
      queryFn: () => inTurn(() => communityApi.youtubeChannel(page.id, link!.url)),
      enabled: !!link && oneByOne,
      staleTime: 5 * 60_000,
      retry: false,
    })),
  })
  const creators: Creator[] = listed.map((entry, at) => {
    const answer = answers.get(entry.page.id)
    const channel = answer?.channel ?? channels[at]?.data ?? undefined
    const failed = !channel && ((listsDone && !!entry.link) || !!channels[at]?.isError)
    return { ...entry, channel, failed }
  })
  return { creators, answered: creators.every((creator) => !creator.link || creator.channel || creator.failed) }
}
