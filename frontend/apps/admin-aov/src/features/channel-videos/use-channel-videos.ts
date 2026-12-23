import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import {
  channelVideoApi,
  channelVideoKeys,
  type ChannelVideoFilter,
  type LibraryChannelState,
} from "./channel-videos-api"
import { readingError } from "./channel-videos-model"

/**
 * Reading needs `tournament:read`; tagging needs write; showing, hiding and the channels need publish. These come from
 * community-service, as on the tournament pages: the Admin session lists the Wiki's capabilities only.
 */
export function useChannelVideoAccess() {
  const access = useTournamentAccess()
  const canEdit = access.canRead && access.canWrite
  return { canRead: access.canRead, canEdit, canPublish: canEdit && access.canPublish }
}

export function useLibraryChannels(enabled = true) {
  return useQuery({
    queryKey: channelVideoKeys.channels,
    queryFn: ({ signal }) => channelVideoApi.channels(signal),
    enabled,
    staleTime: 30_000,
  })
}

export function useChannelVideos(filter: ChannelVideoFilter) {
  return useInfiniteQuery({
    queryKey: channelVideoKeys.list(filter),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => channelVideoApi.list(filter, pageParam, signal),
    getNextPageParam: nextPageOf,
    placeholderData: keepPreviousData,
  })
}

/** How many videos a filter finds, without reading them. */
export function useChannelVideoCount(filter: ChannelVideoFilter, enabled: boolean) {
  return useQuery({
    queryKey: channelVideoKeys.count(filter),
    queryFn: ({ signal }) => channelVideoApi.list(filter, 0, signal),
    select: (page) => page.totalElements,
    enabled,
    staleTime: 30_000,
  }).data
}

/** What can be done with the channels themselves: read them now, read their titles again, turn one on or off. */
export function useChannelActions() {
  const cache = useQueryClient()
  const refreshAll = () => cache.invalidateQueries({ queryKey: channelVideoKeys.all })

  const retag = useMutation({
    mutationFn: () => channelVideoApi.retag(),
    onSuccess: ({ read, changed }) =>
      toast.success(`Đã đọc ${formatNumber(read)} tiêu đề, ${formatNumber(changed)} video đổi loại hoặc tướng.`),
    onSettled: refreshAll,
    meta: { silent: true },
  })
  const sync = useMutation({
    mutationFn: (channel: LibraryChannelState) => channelVideoApi.sync(channel),
    onSuccess: (report) =>
      report.error
        ? toast.error(readingError(report.error))
        : toast.success(report.added ? `Thêm ${formatNumber(report.added)} video mới.` : "Không có video mới."),
    onSettled: refreshAll,
    meta: { silent: true },
  })
  const setChannel = useMutation({
    mutationFn: ({
      channel,
      edit,
    }: {
      channel: LibraryChannelState
      edit: { enabled: boolean; autoPublish: boolean }
    }) => channelVideoApi.updateChannel(channel, edit),
    onSuccess: (saved) =>
      cache.setQueryData<LibraryChannelState[]>(channelVideoKeys.channels, (channels) =>
        channels?.map((channel) => (channel.id === saved.id ? saved : channel)),
      ),
    meta: { silent: true },
  })

  const error = retag.error ?? sync.error ?? setChannel.error
  return { retag, sync, setChannel, error: error ? errorMessage(error) : null }
}
