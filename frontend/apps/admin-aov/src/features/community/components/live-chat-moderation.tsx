import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { EyeOff, Eye, MessageSquareOff, MessageSquare, Radio } from "lucide-react"
import type { LiveChatModeratedMessage } from "@aov/community-contracts"
import { Badge } from "@aov/ui/components/badge"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { Input } from "@aov/ui/components/input"
import { LocalTime } from "@aov/ui/components/local-time"
import { readVideoLink } from "@aov/ui/lib/video-playback"
import { confirmAction } from "@/components/confirm-dialog"
import { Page, PageHeader } from "@/components/page-header"
import { AccessGate } from "@/features/esports/pages/esports-shell"
import { chatError, liveChatApi, liveChatKeys } from "../api/live-chat-api"

/** How long a writer can be stopped from chatting at once, from the menu. */
const MUTES: [hours: number, label: string][] = [
  [1, "1 giờ"],
  [24, "1 ngày"],
  [24 * 7, "7 ngày"],
  [24 * 30, "30 ngày"],
]

/** A YouTube video id, from a link or the id itself. */
function videoOf(text: string) {
  const trimmed = text.trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed
  return readVideoLink(trimmed)?.providerVideoId ?? null
}

/**
 * The chat beside live broadcasts (ADR-046), for moderators: the rooms followed now, and the last 12 hours of a room's
 * own messages, where a message is hidden or shown again and its writer is stopped from chatting for a while.
 */
export function LiveChatModeration() {
  return (
    <AccessGate>
      {(access) =>
        access.canPublish ? (
          <Moderation />
        ) : (
          <Page>
            <p className="type-body">Bạn cần quyền duyệt nội dung để kiểm duyệt chat trực tiếp.</p>
          </Page>
        )
      }
    </AccessGate>
  )
}

function Moderation() {
  const [video, setVideo] = useState<string | null>(null)
  const [link, setLink] = useState("")
  const followed = useQuery({ queryKey: liveChatKeys.followed, queryFn: liveChatApi.followed, refetchInterval: 15_000 })
  const rooms = followed.data ?? []
  const typed = videoOf(link)
  const open = (event: FormEvent) => {
    event.preventDefault()
    if (typed) setVideo(typed)
  }
  return (
    <Page className="mx-auto w-full max-w-[1100px] gap-5">
      <PageHeader
        title="Chat trực tiếp"
        description="Tin của người xem trên Stream trong 12 giờ qua. Tin YouTube kiểm duyệt trên YouTube."
      />
      <section className="admin-section grid gap-3 py-4">
        <h2 className="type-section-title">Phòng đang có người xem</h2>
        {followed.isPending ? (
          <p className="type-meta">Đang tải…</p>
        ) : followed.isError ? (
          <p role="alert" className="type-body text-destructive">
            {chatError(followed.error)}
          </p>
        ) : !rooms.length ? (
          <p className="type-meta">Chưa có phòng nào đang mở.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {rooms.map((room) => (
              <Button
                key={room.videoId}
                variant={video === room.videoId ? "secondary" : "outline"}
                onClick={() => setVideo(room.videoId)}
              >
                <Radio className="size-4 text-(--aov-live)" />
                {room.videoId}
                <span className="type-meta">{room.viewers} người</span>
              </Button>
            ))}
          </div>
        )}
        <form className="flex flex-wrap items-center gap-2" onSubmit={open}>
          <Input
            className="max-w-md"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="Link hoặc mã video YouTube"
            aria-label="Link hoặc mã video YouTube"
          />
          <Button type="submit" variant="outline" disabled={!typed}>
            Mở phòng
          </Button>
        </form>
      </section>
      {video && <RoomMessages key={video} video={video} />}
    </Page>
  )
}

function RoomMessages({ video }: { video: string }) {
  const messages = useQuery({
    queryKey: liveChatKeys.room(video),
    queryFn: () => liveChatApi.messages(video),
    refetchInterval: 10_000,
  })
  const rows = [...(messages.data ?? [])].reverse()
  return (
    <section className="grid gap-3" aria-label={`Tin của phòng ${video}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="type-section-title">Phòng {video}</h2>
        <a
          className="type-meta hover:underline"
          href={`https://www.youtube.com/watch?v=${video}`}
          target="_blank"
          rel="noreferrer"
        >
          Mở trên YouTube
        </a>
      </div>
      {messages.isPending ? (
        <p className="type-meta">Đang tải…</p>
      ) : messages.isError ? (
        <p role="alert" className="type-body text-destructive">
          {chatError(messages.error)}
        </p>
      ) : !rows.length ? (
        <div className="rounded-xl border py-12 text-center">
          <p className="type-body">Chưa có tin nào trong 12 giờ qua.</p>
        </div>
      ) : (
        <ol className="divide-y rounded-xl border">
          {rows.map((row) => (
            <MessageRow key={row.message.id} row={row} video={video} />
          ))}
        </ol>
      )}
    </section>
  )
}

function MessageRow({
  row: { message, hiddenAt, authorMutedUntil },
  video,
}: {
  row: LiveChatModeratedMessage
  video: string
}) {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: liveChatKeys.room(video) })
  const moderate = useMutation({
    mutationFn: (hidden: boolean) => liveChatApi.moderate(message.id, hidden),
    onSuccess: refresh,
    meta: { silent: true },
  })
  const mute = useMutation({
    mutationFn: (hours: number) => liveChatApi.mute(message.id, hours, null),
    onSuccess: refresh,
    meta: { silent: true },
  })
  const askMute = async (hours: number, label: string) => {
    const accepted = await confirmAction({
      title: `Khóa chat của ${message.authorName} trong ${label}?`,
      description: "Tài khoản này không gõ được ở mọi phòng chat cho tới khi hết hạn. Tin đã gửi vẫn giữ nguyên.",
      confirmLabel: `Khóa ${label}`,
    })
    if (accepted) mute.mutate(hours)
  }
  const failure = moderate.error ?? mute.error
  return (
    <li
      className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
      data-hidden={hiddenAt ? "" : undefined}
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <b className="type-label">{message.authorName}</b>
          <span className="type-meta">
            <LocalTime value={message.at} format={{ timeStyle: "short" }} />
          </span>
          {hiddenAt && <Badge variant="secondary">Đã ẩn</Badge>}
          {authorMutedUntil && (
            <Badge variant="outline">
              Bị khóa tới <LocalTime value={authorMutedUntil} format={{ dateStyle: "short", timeStyle: "short" }} />
            </Badge>
          )}
        </p>
        <p className={`type-body mt-1 break-words ${hiddenAt ? "text-muted-foreground line-through" : ""}`}>
          {message.text}
        </p>
        {failure && (
          <p role="alert" className="type-meta mt-1 text-destructive">
            {chatError(failure)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => moderate.mutate(!hiddenAt)}>
          {hiddenAt ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
          {hiddenAt ? "Hiện lại" : "Ẩn"}
        </Button>
        {authorMutedUntil ? (
          <Button size="sm" variant="outline" disabled={mute.isPending} onClick={() => mute.mutate(0)}>
            <MessageSquare className="size-4" /> Bỏ khóa
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" disabled={mute.isPending}>
                <MessageSquareOff className="size-4" /> Khóa chat
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {MUTES.map(([hours, label]) => (
                <DropdownMenuItem key={hours} onSelect={() => void askMute(hours, label)}>
                  Khóa {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  )
}
