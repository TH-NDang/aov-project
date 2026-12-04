import type { LiveChatFollowedRoom, LiveChatModeratedMessage } from "@aov/community-contracts"
import { communityRequest } from "@/app/auth/session"

const send = <T>(path: string, body: unknown) =>
  communityRequest<T>(path, { method: "POST", body: JSON.stringify(body) })

/** Every cache key of the live chat moderation; a moderation refreshes `all`. */
export const liveChatKeys = {
  all: ["live-chat"] as const,
  followed: ["live-chat", "followed"] as const,
  room: (videoId: string) => ["live-chat", "room", videoId] as const,
}

/** The moderation of the chat beside a live broadcast (ADR-046). */
export const liveChatApi = {
  /** Rooms followed now, with how many follow each. */
  followed: () => communityRequest<LiveChatFollowedRoom[]>("/admin/live-chats"),
  /** The site's messages of the last 12 hours in a room, oldest first, taken-down ones included. */
  messages: (videoId: string) =>
    communityRequest<LiveChatModeratedMessage[]>(`/admin/live-chats/youtube/${encodeURIComponent(videoId)}/messages`),
  moderate: (messageId: string, hidden: boolean) =>
    send<void>(`/admin/live-chat-messages/${encodeURIComponent(messageId)}/moderate`, { hidden }),
  /** Stops the writer of a message from chatting for `hours`; 0 lets them chat again. */
  mute: (messageId: string, hours: number, reason: string | null) =>
    send<{ until: string | null }>(`/admin/live-chat-messages/${encodeURIComponent(messageId)}/mute`, {
      hours,
      reason,
    }),
}

/** The words of a failed moderation, from its problem code. */
export function chatError(error: unknown): string {
  const code = (error as { code?: string })?.code
  if (code === "LIVE_CHAT_NOT_FOUND")
    return "Không tìm thấy phòng hoặc tin này. Video có thể chưa được chiếu trên Stream."
  if (code === "LIVE_CHAT_INVALID") return "Thời gian khóa từ 0 đến 8760 giờ, lý do tối đa 200 ký tự."
  if (code === "FORBIDDEN") return "Bạn cần quyền duyệt nội dung để kiểm duyệt chat."
  return "Chưa hoàn tất thao tác. Hãy kiểm tra kết nối và thử lại."
}
