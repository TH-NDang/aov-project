import { useState } from "react"
import { Loader2, Plus, ScanText } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { ErrorState, LoadingState } from "@/components/query-state"
import { ToolSheet } from "@/components/tool-sheet"
import { AddChannelDialog } from "./add-channel-dialog"
import { ChannelCard } from "./channel-card"
import { useChannelActions, useLibraryChannels } from "./use-channel-videos"

/** The channels the Wiki reads by itself: how each is doing, which are on, and reading them or their titles again. */
export function ChannelsSheet({
  open,
  canPublish,
  channel,
  onChannel,
  onClose,
}: {
  open: boolean
  canPublish: boolean
  /** The channel the list is narrowed to, by its YouTube id. */
  channel: string | null
  onChannel: (channelId: string) => void
  onClose: () => void
}) {
  const channels = useLibraryChannels(open)
  const { retag, sync, setChannel, error } = useChannelActions()
  const [adding, setAdding] = useState(false)
  return (
    <ToolSheet title="Kênh chính thức" open={open} onClose={onClose}>
      {canPublish && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setAdding(true)}>
            <Plus aria-hidden /> Thêm kênh
          </Button>
          <Button type="button" variant="ghost" disabled={retag.isPending} onClick={() => retag.mutate()}>
            {retag.isPending ? <Loader2 aria-hidden className="animate-spin" /> : <ScanText aria-hidden />} Đọc lại tiêu
            đề
          </Button>
        </div>
      )}
      {error && <ErrorState message={error} />}
      {channels.isPending && <LoadingState>Đang tải kênh…</LoadingState>}
      {channels.isLoadingError && <ErrorState error={channels.error} onRetry={() => void channels.refetch()} />}
      <ul className="grid gap-3">
        {channels.data?.map((item) => (
          <ChannelCard
            key={item.id}
            channel={item}
            canPublish={canPublish}
            filtering={channel === item.channelId}
            syncing={sync.isPending && sync.variables?.id === item.id}
            onFilter={() => onChannel(channel === item.channelId ? "" : item.channelId)}
            onSync={() => sync.mutate(item)}
            onChange={(edit) => setChannel.mutate({ channel: item, edit })}
          />
        ))}
      </ul>
      <AddChannelDialog open={adding} onClose={() => setAdding(false)} />
    </ToolSheet>
  )
}
