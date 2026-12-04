import type { LiveChatMessage, LiveChatRoom } from "@aov/community-contracts"
import { COMMUNITY_API_ROOT } from "./api-client"
import { communityRequest } from "./stream-api"

/** The only platform whose broadcasts have a room so far (ADR-046). */
const PLATFORM = "youtube"
const room = (videoId: string) => `/live-chats/${PLATFORM}/${encodeURIComponent(videoId)}`

/** Every endpoint of the chat beside a live broadcast (ADR-046). */
export const liveChatApi = {
  /** The room of a broadcast the site shows; 404 for any other video. */
  room: (videoId: string, signal?: AbortSignal) => communityRequest<LiveChatRoom>(room(videoId), { signal }),
  /** The address of the room's event stream, read in `locale` or as written. Public, so it needs no token. */
  eventsUrl: (videoId: string, locale: string | null) =>
    `${COMMUNITY_API_ROOT}${room(videoId)}/events${locale ? `?${new URLSearchParams({ translate: locale })}` : ""}`,
  write: (videoId: string, text: string) =>
    communityRequest<LiveChatMessage>(`/me${room(videoId)}/messages`, { body: { text } }),
  /** Takes down a message the reader wrote. */
  remove: (messageId: string) =>
    communityRequest<void>(`/me/live-chat-messages/${encodeURIComponent(messageId)}/remove`, { body: {} }),
}

/** Every query key of the live chat. */
export const liveChatKeys = {
  room: (videoId: string) => ["live-chat-room", videoId] as const,
}
