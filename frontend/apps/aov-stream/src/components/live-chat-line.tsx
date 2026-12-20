import type { LiveChatBadge, LiveChatMessage } from "@aov/community-contracts"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./live-chat-line.css"

const BADGES: Record<LiveChatBadge, [string, string]> = {
  OWNER: ["Chủ kênh", "Channel owner"],
  MODERATOR: ["Quản trị", "Moderator"],
  MEMBER: ["Hội viên", "Member"],
  VERIFIED: ["Đã xác minh", "Verified"],
}

/** The first letter of a name, for a writer without a picture. */
const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "?"

/** One message of a live chat: who wrote it and where, and its words as written. */
export function LiveChatLine({
  message,
  mine,
  onRemove,
}: {
  message: LiveChatMessage
  /** The reader wrote it, so it can be taken down. */
  mine: boolean
  onRemove: () => void
}) {
  const { text } = useStreamLocale()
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
            <Tip label={"YouTube"}>
              <span className="hub-chat-from">
                <StreamIcon name="play" size={12} />
                <span className="sr-only">YouTube: </span>
              </span>
            </Tip>
          )}
          <b>{message.authorName}</b>
          {message.badges
            .filter((badge) => badge !== "MEMBER" || !lead)
            .map((badge) => (
              <Tip key={badge} label={text(...BADGES[badge])}>
                <span className="hub-chat-badge" data-badge={badge}>
                  {badge === "VERIFIED" ? <StreamIcon name="check" size={12} /> : text(...BADGES[badge])}
                </span>
              </Tip>
            ))}
          {message.paid && <span className="hub-chat-paid">{message.paid}</span>}
        </span>{" "}
        <span className="hub-chat-text">{message.text}</span>
      </p>
      {mine && (
        <button type="button" className="hub-chat-remove" onClick={onRemove} aria-label={text("Gỡ tin", "Remove")}>
          <StreamIcon name="close" size={14} />
        </button>
      )}
    </li>
  )
}
