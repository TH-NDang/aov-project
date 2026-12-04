import { useState, type FormEvent } from "react"
import { ApiError } from "../lib/api-client"
import { useCommunitySession } from "../lib/stream-auth"
import { useSignedInAction } from "./community-signin"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./live-chat-composer.css"

/** The longest message the service takes (ADR-046). */
export const LONGEST_MESSAGE = 200
/** From this length on the composer counts what is left. */
const COUNT_FROM = 160

/** Code points, as the service counts them, so an emoji is one. */
const lengthOf = (text: string) => [...text].length

/**
 * Where a viewer writes in the chat: a line and a send button for an account, a way to sign in for a visitor, and a
 * note while the broadcast is over. A refused message stays in the line with the reason under it.
 */
export function LiveChatComposer({
  open,
  sending,
  error,
  onSend,
}: {
  open: boolean
  sending: boolean
  error: Error | null
  /** Sends the text; resolves once it is written, rejects when it is refused. */
  onSend: (text: string) => Promise<unknown>
}) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const signedIn = useSignedInAction()
  const [draft, setDraft] = useState("")
  const length = lengthOf(draft.trim())

  if (!open)
    return (
      <p className="hub-chat-closed">
        {text("Buổi phát đã kết thúc, chat chỉ còn đọc.", "The broadcast is over; the chat is read only.")}
      </p>
    )
  if (session.status !== "authenticated")
    return (
      <button
        type="button"
        className="hub-chat-join"
        onClick={() =>
          signedIn(
            text("Đăng nhập để chat cùng mọi người đang xem.", "Sign in to chat with everyone watching."),
            () => {},
          )
        }
      >
        <StreamIcon name="message" size={16} />
        {text("Đăng nhập để chat", "Sign in to chat")}
      </button>
    )

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const message = draft.trim()
    if (!message || length > LONGEST_MESSAGE || sending) return
    onSend(message).then(
      () => setDraft(""),
      () => {},
    )
  }
  const refused = error instanceof ApiError ? error.message : error ? text("Chưa gửi được.", "Not sent.") : null
  return (
    <form className="hub-chat-composer" onSubmit={submit}>
      <div className="hub-chat-field">
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={text("Nhắn gì đó…", "Say something…")}
          aria-label={text("Tin nhắn", "Message")}
          enterKeyHint="send"
          autoComplete="off"
          maxLength={LONGEST_MESSAGE * 2}
        />
        {length >= COUNT_FROM && (
          <span className="hub-chat-count" data-over={length > LONGEST_MESSAGE || undefined}>
            {LONGEST_MESSAGE - length}
          </span>
        )}
        <button
          type="submit"
          className="hub-chat-send"
          disabled={!length || length > LONGEST_MESSAGE || sending}
          aria-label={text("Gửi", "Send")}
        >
          <StreamIcon name="send" size={18} />
        </button>
      </div>
      {refused && (
        <p className="hub-chat-refused" role="alert">
          {refused}
        </p>
      )}
    </form>
  )
}
