import { useLayoutEffect, useRef, useState } from "react"
import type { LiveChatYouTube } from "@aov/community-contracts"
import { useAutoTranslate } from "@aov/ui/lib/auto-translate"
import { useChatRoom, useLiveChat } from "../lib/use-live-chat"
import { LiveChatComposer } from "./live-chat-composer"
import { LiveChatLine } from "./live-chat-line"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./live-chat.css"

/** How close to the end of the list still counts as reading the newest messages. */
const NEAR_END = 48

/** What the YouTube chat of the room is doing, in a word, and why, in a sentence; nothing while it is off. */
const YOUTUBE: Record<Exclude<LiveChatYouTube, "OFF">, [string, string, string, string]> = {
  ON: ["Có chat YouTube", "With YouTube chat", "Tin trên YouTube hiện ở đây.", "Messages on YouTube show here."],
  PAUSED: [
    "YouTube tạm dừng",
    "YouTube paused",
    "Chat YouTube tạm dừng, chat trên Stream vẫn chạy.",
    "The YouTube chat is paused; the chat on Stream goes on.",
  ],
  ENDED: [
    "YouTube đã đóng chat",
    "YouTube chat closed",
    "Chat trên YouTube đã đóng.",
    "The chat on YouTube is closed.",
  ],
}

/**
 * The chat beside a live broadcast (ADR-046): what viewers write on Stream and in the broadcast's YouTube chat in one
 * list, the newest at the bottom, and a line to write in. The reader can have it translated into their language; it
 * starts that way when they turned on auto-translate.
 */
export function LiveChat({ video }: { video: string }) {
  const { text, languageTag } = useStreamLocale()
  const auto = useAutoTranslate()
  const [wanted, setWanted] = useState<boolean | null>(null)
  const room = useChatRoom(video)
  const offered = !!room.data?.translation && room.data.translationLocales.includes(languageTag)
  const translating = offered && (wanted ?? auto)
  const chat = useLiveChat(video, translating ? languageTag : null)
  const { view } = chat
  const list = useRef<HTMLOListElement>(null)
  const atEnd = useRef(true)
  const [behind, setBehind] = useState(false)
  const last = view.lines.at(-1)?.id

  // The newest message comes into sight while the reader is at the end; otherwise a button says that there is more.
  useLayoutEffect(() => {
    if (last && !atEnd.current) setBehind(true)
  }, [last])
  // Translations and taken-down messages change the height too: a reader at the end stays there.
  useLayoutEffect(() => {
    const element = list.current
    if (element && atEnd.current) element.scrollTop = element.scrollHeight
  }, [view, translating])

  const toEnd = () => {
    const element = list.current
    if (element) element.scrollTo({ top: element.scrollHeight, behavior: "smooth" })
    setBehind(false)
  }
  const youtube = view.youtube === "OFF" ? null : YOUTUBE[view.youtube]

  return (
    <section className="hub-chat" aria-label={text("Chat trực tiếp", "Live chat")}>
      <header className="hub-chat-head">
        <h2>{text("Chat", "Chat")}</h2>
        {youtube && (
          <span className="hub-chat-youtube" data-state={view.youtube} title={text(youtube[2], youtube[3])}>
            <StreamIcon name="play" size={12} />
            {text(youtube[0], youtube[1])}
          </span>
        )}
        {offered && view.translation && (
          <button
            type="button"
            className="hub-chat-translate"
            aria-pressed={translating}
            onClick={() => setWanted(!translating)}
            title={text("Dịch tin sang ngôn ngữ của bạn", "Translate messages into your language")}
          >
            <StreamIcon name="globe" size={16} />
            {text("Dịch", "Translate")}
          </button>
        )}
      </header>
      <ol
        ref={list}
        className="hub-chat-lines"
        aria-live="polite"
        aria-relevant="additions"
        onScroll={({ currentTarget: element }) => {
          atEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_END
          if (atEnd.current) setBehind(false)
        }}
      >
        {view.lines.map((message) => (
          <LiveChatLine
            key={message.id}
            message={message}
            translation={translating ? view.translated[message.id] || null : null}
            mine={chat.mine(message.id)}
            onRemove={() => chat.remove.mutate(message.id)}
          />
        ))}
      </ol>
      {!view.lines.length && (
        <p className="hub-chat-empty">
          {room.isPending
            ? text("Đang mở chat…", "Opening the chat…")
            : room.isError
              ? text("Chưa mở được chat.", "The chat could not be opened.")
              : text("Chưa có tin nào.", "No messages yet.")}
        </p>
      )}
      {behind && (
        <button type="button" className="hub-chat-behind" onClick={toEnd}>
          <StreamIcon name="chevronDown" size={14} />
          {text("Tin mới", "New messages")}
        </button>
      )}
      <div className="hub-chat-foot">
        <LiveChatComposer
          open={view.open}
          sending={chat.write.isPending}
          error={chat.write.error}
          onSend={(message) => {
            // What the reader sends brings them back to the newest messages.
            atEnd.current = true
            return chat.write.mutateAsync(message)
          }}
        />
      </div>
    </section>
  )
}
