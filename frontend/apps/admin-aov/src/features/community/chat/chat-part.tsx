import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Radio } from "lucide-react"
import type { LiveChatModeratedRoom } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { readVideoLink, videoThumbnail } from "@aov/ui/lib/video-playback"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { formatNumber } from "@/lib/text"
import { chatError, liveChatApi, liveChatKeys } from "../api/live-chat-api"
import { RoomMessages } from "./room-messages"
import "./chat-part.css"

const keyOf = (room: LiveChatModeratedRoom) => room.videoId
const roomName = ({ title, videoId }: LiveChatModeratedRoom) => title || `Video ${videoId}`

/** A YouTube video id, from a link or the id itself. */
function videoOf(text: string) {
  const trimmed = text.trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed
  return readVideoLink(trimmed)?.providerVideoId ?? null
}

/**
 * The chat beside live broadcasts (ADR-046): the rooms with viewers now or messages of the last 12 hours, and what was
 * written in the open one. Any other room opens by the link of its video.
 */
export function ChatPart() {
  const client = useQueryClient()
  const [added, setAdded] = useState<LiveChatModeratedRoom[]>([])
  const rooms = useQuery({ queryKey: liveChatKeys.rooms, queryFn: liveChatApi.rooms, refetchInterval: 15_000 })
  const view = useDetailOpen()
  const known = rooms.data ?? []
  const queue = useWorkQueue({
    rows: [...added.filter(({ videoId }) => !known.some((room) => room.videoId === videoId)), ...known],
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: liveChatKeys.all }),
    errorText: chatError,
  })

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={rooms}
      label="Phòng chat"
      empty="Chưa có phòng nào trong 12 giờ qua"
      lead={
        <OpenRoom
          onOpen={(videoId) => {
            const at = queue.items.findIndex((room) => room.videoId === videoId)
            if (at >= 0) return queue.open(at)
            const room = { platform: "youtube", videoId, title: null, viewers: 0, messages: 0, lastAt: null }
            setAdded((now) => [room, ...now])
          }}
        />
      }
      row={(room) => (
        <>
          <img
            src={videoThumbnail({ providerVideoId: room.videoId }, "mq") ?? undefined}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="cht-picture"
          />
          <span className="min-w-0 flex-1">
            <span className="type-body line-clamp-2">{roomName(room)}</span>
            <span className="type-meta que-line">
              {room.viewers > 0 && (
                <span className="cht-live">
                  <Radio aria-hidden className="size-3.5" /> {formatNumber(room.viewers)} đang xem
                </span>
              )}
              <span>{room.messages ? `${formatNumber(room.messages)} tin` : "Chưa có tin"}</span>
            </span>
          </span>
        </>
      )}
      detail={(room) => <RoomMessages room={room} />}
    />
  )
}

/** Opens the room of a video that is not in the list, such as one that starts later. */
function OpenRoom({ onOpen }: { onOpen: (videoId: string) => void }) {
  const [link, setLink] = useState("")
  const typed = videoOf(link)
  const open = (event: FormEvent) => {
    event.preventDefault()
    if (!typed) return
    onOpen(typed)
    setLink("")
  }
  return (
    <form className="cht-open" onSubmit={open}>
      <Input
        value={link}
        onChange={(event) => setLink(event.target.value)}
        placeholder="Dán link YouTube để mở phòng khác"
        aria-label="Link hoặc mã video YouTube"
      />
      {typed && (
        <Button type="submit" variant="outline">
          Mở
        </Button>
      )}
    </form>
  )
}
