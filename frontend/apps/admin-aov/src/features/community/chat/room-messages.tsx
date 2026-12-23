import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ExternalLink, Eye, EyeOff, MessageSquare, MessageSquareOff } from "lucide-react"
import { toast } from "sonner"
import type { LiveChatModeratedMessage, LiveChatModeratedRoom } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { LocalTime } from "@aov/ui/components/local-time"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { chatError, liveChatApi, liveChatKeys } from "../api/live-chat-api"

/** How long a writer can be stopped from chatting, from the menu. */
const MUTES: [hours: number, label: string][] = [
  [1, "1 giờ"],
  [24, "1 ngày"],
  [24 * 7, "7 ngày"],
  [24 * 30, "30 ngày"],
]
const TIME: Intl.DateTimeFormatOptions = { timeStyle: "short" }
const UNTIL: Intl.DateTimeFormatOptions = { dateStyle: "short", timeStyle: "short" }

/** What was written in a room on Stream during the last 12 hours, the newest first; it keeps up by itself. */
export function RoomMessages({ room }: { room: LiveChatModeratedRoom }) {
  const { videoId } = room
  const messages = useQuery({
    queryKey: liveChatKeys.room(videoId),
    queryFn: () => liveChatApi.messages(videoId),
    refetchInterval: 10_000,
  })
  const rows = [...(messages.data ?? [])].reverse()
  return (
    <div className="cht-room">
      <header>
        <h2 className="type-section-title text-pretty">{room.title || `Video ${videoId}`}</h2>
        <Button asChild variant="ghost" size="icon">
          <a
            href={`https://www.youtube.com/watch?v=${videoId}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Mở trên YouTube"
            title="Mở trên YouTube"
          >
            <ExternalLink aria-hidden />
          </a>
        </Button>
      </header>
      {messages.isPending ? (
        <LoadingState />
      ) : messages.isLoadingError ? (
        <ErrorState message={chatError(messages.error)} onRetry={() => void messages.refetch()} />
      ) : !rows.length ? (
        <EmptyState>Chưa có tin nào trong 12 giờ qua</EmptyState>
      ) : (
        <ol className="cht-messages" aria-label="Tin nhắn">
          {rows.map((row) => (
            <Message key={row.message.id} row={row} videoId={videoId} />
          ))}
        </ol>
      )}
    </div>
  )
}

/** One message, taken off or put back at a press; its writer can be stopped from chatting for a while. */
function Message({
  row: { message, hiddenAt, authorMutedUntil },
  videoId,
}: {
  row: LiveChatModeratedMessage
  videoId: string
}) {
  const client = useQueryClient()
  const step = useMutation({
    mutationFn: ({ write }: { write: () => Promise<unknown>; done?: string; undo?: () => void }) => write(),
    meta: { silent: true },
    onSuccess: (_, { done, undo }) => {
      if (done) toast.success(done, { id: "chat-step", action: undo && { label: "Hoàn tác", onClick: undo } })
      return client.invalidateQueries({ queryKey: liveChatKeys.room(videoId) })
    },
    onError: (error) => toast.error(chatError(error)),
  })
  const setHidden = (hidden: boolean) => step.mutate({ write: () => liveChatApi.moderate(message.id, hidden) })
  const unmute = () =>
    step.mutate({ write: () => liveChatApi.mute(message.id, 0), done: `${message.authorName} chat lại được` })
  const mute = (hours: number, label: string) =>
    step.mutate({
      write: () => liveChatApi.mute(message.id, hours),
      done: `Đã khóa chat của ${message.authorName} ${label}`,
      undo: unmute,
    })
  return (
    <li className="cht-message" data-hidden={hiddenAt ? true : undefined}>
      <div className="min-w-0">
        <p className="cht-writer">
          <b className="type-label">{message.authorName}</b>
          <span className="type-meta tabular-nums">
            <LocalTime value={message.at} format={TIME} />
          </span>
          {hiddenAt && <span className="type-meta">Đã ẩn</span>}
          {authorMutedUntil && (
            <span className="type-meta cht-muted">
              Khóa chat tới <LocalTime value={authorMutedUntil} format={UNTIL} />
            </span>
          )}
        </p>
        <p className="type-body cht-text">{message.text}</p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={hiddenAt ? "Hiện lại tin" : "Ẩn tin"}
        title={hiddenAt ? "Hiện lại tin" : "Ẩn tin"}
        disabled={step.isPending}
        onClick={() => setHidden(!hiddenAt)}
      >
        {hiddenAt ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
      </Button>
      {authorMutedUntil ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Bỏ khóa chat của ${message.authorName}`}
          title="Bỏ khóa chat"
          disabled={step.isPending}
          onClick={unmute}
        >
          <MessageSquare aria-hidden />
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Khóa chat của ${message.authorName}`}
              title="Khóa chat"
              disabled={step.isPending}
            >
              <MessageSquareOff aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Khóa chat ở mọi phòng</DropdownMenuLabel>
            {MUTES.map(([hours, label]) => (
              <DropdownMenuItem key={hours} onSelect={() => mute(hours, label)}>
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}
