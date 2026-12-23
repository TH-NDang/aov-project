/** Where a message of a live chat was written: on the site, or in the chat of the broadcast on YouTube (ADR-046). */
export type LiveChatSource = "SITE" | "YOUTUBE"

/** What YouTube says of a writer of its chat. */
export type LiveChatBadge = "OWNER" | "MODERATOR" | "MEMBER" | "VERIFIED"

/**
 * How the YouTube chat of a room stands: read (ON), not read because the broadcast has none or the service has no key
 * (OFF), held back for today's quota or for too many rooms at once (PAUSED), or over (ENDED).
 */
export type LiveChatYouTube = "ON" | "OFF" | "PAUSED" | "ENDED"

/** One message of a live chat. `paid` is the amount of a Super Chat or Super Sticker as YouTube writes it. */
export type LiveChatMessage = {
  id: string
  source: LiveChatSource
  authorName: string
  authorAvatarUrl: string | null
  /** The member page of a site writer who shows one, else null. */
  authorId: string | null
  authorProfileKey: string | null
  badges: LiveChatBadge[]
  text: string
  at: string
  paid: string | null
}

/** A room as a viewer finds it: whether writing is open, its YouTube chat and its latest messages, oldest first. */
export type LiveChatRoom = {
  platform: string
  videoId: string
  open: boolean
  youtube: LiveChatYouTube
  messages: LiveChatMessage[]
}

/**
 * What the stream of a room sends, by event name. `spreadMillis` is how long the next batch of the same source is
 * away, so a viewer can let a batch in bit by bit.
 */
export type LiveChatEvent =
  | { type: "state"; open: boolean; youtube: LiveChatYouTube }
  | { type: "messages"; messages: LiveChatMessage[]; spreadMillis: number }
  | { type: "hidden"; ids: string[] }

/**
 * A room a moderator may have to look at: followed now, or written in during the last 12 hours. `title` is the
 * broadcast's name on YouTube, once the service has read it.
 */
export type LiveChatModeratedRoom = {
  platform: string
  videoId: string
  title: string | null
  viewers: number
  /** The site's own messages of the last 12 hours, taken-down ones included, and when the newest was written. */
  messages: number
  lastAt: string | null
}

/** A message of the site's chat as a moderator reads it: when it was taken down and until when its writer is muted. */
export type LiveChatModeratedMessage = {
  message: LiveChatMessage
  hiddenAt: string | null
  authorMutedUntil: string | null
}
