import { useState } from "react"
import type { LiveChatBadge, LiveChatMessage } from "@aov/community-contracts"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./live-chat-line.css"

const BADGES: Record<LiveChatBadge, [string, string]> = {
  OWNER: ["Chủ kênh", "Channel owner"],
  MODERATOR: ["Quản trị", "Moderator"],
  MEMBER: ["Hội viên", "Member"],
  VERIFIED: ["Đã xác minh", "Verified"],
}

/** The first letter of a name, for a writer without a picture. */
const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "?"

/**
 * One message of a live chat: who wrote it and where, and its words, translated when the reader asked for that. A tap
 * on a translated message shows it as written, and back.
 */
export function LiveChatLine({
  message,
  translation,
  mine,
  onRemove,
}: {
  message: LiveChatMessage
  /** The message in the reader's language; null to show it as written. */
  translation: string | null
  /** The reader wrote it, so it can be taken down. */
  mine: boolean
  onRemove: () => void
}) {
  const { text } = useStreamLocale()
  const [original, setOriginal] = useState(false)
  const translated = !!translation && !original
  const youtube = message.source === "YOUTUBE"
  const lead = message.badges.includes("OWNER") ? "OWNER" : message.badges.includes("MODERATOR") ? "MODERATOR" : null
  return (
    <li className="hub-chat-line" data-source={message.source} data-paid={message.paid ? "" : undefined}>
      <span className="hub-chat-face" aria-hidden="true">
        {message.authorAvatarUrl ? (
          <img src={message.authorAvatarUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          initial(message.authorName)
        )}
      </span>
      <p className="hub-chat-words">
        <span className="hub-chat-who" data-lead={lead ?? undefined}>
          {youtube && (
            <span className="hub-chat-from" title="YouTube">
              <StreamIcon name="play" size={12} />
              <span className="sr-only">YouTube: </span>
            </span>
          )}
          <b>{message.authorName}</b>
          {message.badges
            .filter((badge) => badge !== "MEMBER" || !lead)
            .map((badge) => (
              <span key={badge} className="hub-chat-badge" data-badge={badge} title={text(...BADGES[badge])}>
                {badge === "VERIFIED" ? <StreamIcon name="check" size={12} /> : text(...BADGES[badge])}
              </span>
            ))}
          {message.paid && <span className="hub-chat-paid">{message.paid}</span>}
        </span>{" "}
        {translation ? (
          // A button would stand on a line of its own; this one flows after the name like the words it holds.
          <span
            role="button"
            tabIndex={0}
            className="hub-chat-text"
            data-toggle=""
            data-translated={translated || undefined}
            onClick={() => setOriginal((was) => !was)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return
              event.preventDefault()
              setOriginal((was) => !was)
            }}
            title={translated ? text("Chạm để xem bản gốc", "Tap to see the original") : undefined}
          >
            {translated ? translation : message.text}
          </span>
        ) : (
          <span className="hub-chat-text">{message.text}</span>
        )}
      </p>
      {mine && (
        <button type="button" className="hub-chat-remove" onClick={onRemove} aria-label={text("Gỡ tin", "Remove")}>
          <StreamIcon name="close" size={14} />
        </button>
      )}
    </li>
  )
}
