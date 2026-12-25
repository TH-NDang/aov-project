import type { LiveChatModeratedRoom, LiveChatModeratedMessage } from "@aov/community-contracts"
import { communityRequest } from "@/app/auth/session"

const send = <T>(path: string, body: unknown) =>
  communityRequest<T>(path, { method: "POST", body: JSON.stringify(body) })

/** Every cache key of the live chat moderation. */
export const liveChatKeys = {
  all: ["live-chat"] as const,
  rooms: ["live-chat", "rooms"] as const,
  room: (videoId: string) => ["live-chat", "room", videoId] as const,
}

/** The moderation of the chat beside a live broadcast (ADR-046). */
export const liveChatApi = {
  /** Rooms followed now or written in during the last 12 hours, the most followed first. */
  rooms: () => communityRequest<LiveChatModeratedRoom[]>("/admin/live-chats"),
  /** The site's messages of the last 12 hours in a room, oldest first, taken-down ones included. */
  messages: (videoId: string) =>
    communityRequest<LiveChatModeratedMessage[]>(`/admin/live-chats/youtube/${encodeURIComponent(videoId)}/messages`),
  moderate: (messageId: string, hidden: boolean) =>
    send<void>(`/admin/live-chat-messages/${encodeURIComponent(messageId)}/moderate`, { hidden }),
  /** Stops the writer of a message from chatting for `hours`; 0 lets them chat again. */
  mute: (messageId: string, hours: number) =>
    send<{ until: string | null }>(`/admin/live-chat-messages/${encodeURIComponent(messageId)}/mute`, {
      hours,
      reason: null,
    }),
}

/** The words of a failed moderation, from its problem code. */
export function chatError(error: unknown): string {
  const code = (error as { code?: string })?.code
  if (code === "LIVE_CHAT_NOT_FOUND")
    return "Không tìm thấy phòng hoặc tin này. Video có thể chưa được chiếu trên Stream."
  if (code === "FORBIDDEN") return "Bạn cần quyền duyệt nội dung để kiểm duyệt chat."
  return "Chưa hoàn tất thao tác. Hãy kiểm tra kết nối và thử lại."
}
