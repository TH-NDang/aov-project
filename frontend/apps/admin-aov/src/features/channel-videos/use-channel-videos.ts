import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query"
import { toast } from "sonner"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { errorMessage } from "@/lib/api/errors"
import type { PageSlice } from "@/lib/hero-types"
import { formatNumber } from "@/lib/text"
import {
  channelVideoApi,
  channelVideoKeys,
  type ChannelVideo,
  type ChannelEdit,
  type ChannelVideoEdit,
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
  return { canEdit, canPublish: canEdit && access.canPublish }
}

export function useLibraryChannels() {
  return useQuery({
    queryKey: channelVideoKeys.channels,
    queryFn: ({ signal }) => channelVideoApi.channels(signal),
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

type ListData = InfiniteData<PageSlice<ChannelVideo>, number>

/**
 * Edits to videos and channels. A changed video is put back into every loaded list in its place, so the row an editor
 * just hid stays where it was and can be shown again; the lists are read again when a filter changes.
 */
export function useChannelVideoActions() {
  const cache = useQueryClient()
  const refreshAll = () => cache.invalidateQueries({ queryKey: channelVideoKeys.all })
  const refreshChannels = () => cache.invalidateQueries({ queryKey: channelVideoKeys.channels })
  const replace = (saved: ChannelVideo) =>
    cache.setQueriesData<ListData>({ queryKey: channelVideoKeys.lists }, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.map((video) => (video.id === saved.id ? saved : video)),
            })),
          }
        : data,
    )

  const update = useMutation({
    mutationFn: ({ video, edit }: { video: ChannelVideo; edit: ChannelVideoEdit }) =>
      channelVideoApi.update(video, edit),
    onSuccess: (saved, { edit }) => {
      replace(saved)
      if (edit.status) void refreshChannels()
    },
    meta: { silent: true },
  })
  const bulk = useMutation({
    mutationFn: ({ ids, edit }: { ids: string[]; edit: Parameters<typeof channelVideoApi.bulk>[1] }) =>
      channelVideoApi.bulk(ids, edit),
    onSuccess: ({ changed }) => toast.success(`Đã đổi ${formatNumber(changed)} video.`),
    onSettled: refreshAll,
    meta: { silent: true },
  })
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
    mutationFn: ({ channel, edit }: { channel: LibraryChannelState; edit: ChannelEdit }) =>
      channelVideoApi.updateChannel(channel, edit),
    onSuccess: (saved, { channel }) => {
      cache.setQueryData<LibraryChannelState[]>(channelVideoKeys.channels, (channels) =>
        channels?.map((item) => (item.id === saved.id ? saved : item)),
      )
      // The list may be filtered by the kind of channel.
      if (saved.kind !== channel.kind) void cache.invalidateQueries({ queryKey: channelVideoKeys.lists })
    },
    meta: { silent: true },
  })

  const error = update.error ?? bulk.error ?? retag.error ?? sync.error ?? setChannel.error
  return {
    update,
    bulk,
    retag,
    sync,
    setChannel,
    error: error ? errorMessage(error) : null,
    busy: update.isPending || bulk.isPending || retag.isPending,
  }
}
