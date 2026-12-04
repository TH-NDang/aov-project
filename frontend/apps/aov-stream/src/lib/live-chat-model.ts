import type { LiveChatEvent, LiveChatMessage, LiveChatRoom, LiveChatYouTube } from "@aov/community-contracts"

/** The most messages a room keeps on screen; older ones leave from the top. */
export const SHOWN_AT_MOST = 200
/** Taken-down messages remembered, so a late copy of one never comes back. */
const GONE_AT_MOST = 500

/** A YouTube message held back until its turn, so a batch comes in bit by bit rather than all at once. */
export type Waiting = { message: LiveChatMessage; due: number }

/** What a viewer sees of a room (ADR-046). */
export type ChatView = {
  open: boolean
  youtube: LiveChatYouTube
  translation: boolean
  /** On screen, oldest first. */
  lines: LiveChatMessage[]
  waiting: Waiting[]
  /** Translations into the reader's language by message id; an empty text where none is needed. */
  translated: Record<string, string>
  gone: string[]
}

export type ChatAction =
  | { kind: "room"; room: LiveChatRoom }
  | { kind: "event"; event: LiveChatEvent; now: number }
  | { kind: "tick"; now: number }
  | { kind: "written"; message: LiveChatMessage }
  | { kind: "removed"; id: string }
  /** The reader chose another language: what was translated before is of no use. */
  | { kind: "language" }

export const emptyChat: ChatView = {
  open: false,
  youtube: "OFF",
  translation: false,
  lines: [],
  waiting: [],
  translated: {},
  gone: [],
}

const lastOf = (lines: LiveChatMessage[]) => lines.slice(-SHOWN_AT_MOST)

/** The messages of `incoming` not seen yet, in their order. */
function fresh(view: ChatView, incoming: LiveChatMessage[]) {
  const known = new Set([
    ...view.gone,
    ...view.lines.map(({ id }) => id),
    ...view.waiting.map(({ message }) => message.id),
  ])
  return incoming.filter(({ id }) => {
    if (known.has(id)) return false
    known.add(id)
    return true
  })
}

/**
 * New messages: those of the site at once, those of YouTube spread over `spreadMillis`, the first at once. A new batch
 * of YouTube lets in what still waits of the one before, so the chat never falls further behind.
 */
function arrived(view: ChatView, messages: LiveChatMessage[], spreadMillis: number, now: number): ChatView {
  const news = fresh(view, messages)
  if (!news.length) return view
  const youtube = spreadMillis > 0 ? news.filter(({ source }) => source === "YOUTUBE") : []
  const atOnce = news.filter((message) => !youtube.includes(message))
  if (!youtube.length) return { ...view, lines: lastOf([...view.lines, ...atOnce]) }
  const step = youtube.length > 1 ? spreadMillis / youtube.length : 0
  return {
    ...view,
    lines: lastOf([...view.lines, ...view.waiting.map(({ message }) => message), ...atOnce]),
    waiting: youtube.map((message, index) => ({ message, due: now + Math.round(index * step) })),
  }
}

function hidden(view: ChatView, ids: string[]): ChatView {
  const gone = new Set(ids)
  return {
    ...view,
    lines: view.lines.filter(({ id }) => !gone.has(id)),
    waiting: view.waiting.filter(({ message }) => !gone.has(message.id)),
    gone: [...view.gone, ...ids].slice(-GONE_AT_MOST),
  }
}

/** Lets in what waited until `now`. */
function due(view: ChatView, now: number): ChatView {
  const ready = view.waiting.filter((waiting) => waiting.due <= now)
  if (!ready.length) return view
  return {
    ...view,
    lines: lastOf([...view.lines, ...ready.map(({ message }) => message)]),
    waiting: view.waiting.filter((waiting) => waiting.due > now),
  }
}

export function chatReducer(view: ChatView, action: ChatAction): ChatView {
  switch (action.kind) {
    case "room": {
      const { open, youtube, translation, messages } = action.room
      return { ...arrived(view, messages, 0, 0), open, youtube, translation }
    }
    case "tick":
      return due(view, action.now)
    case "written":
      return arrived(view, [action.message], 0, 0)
    case "removed":
      return hidden(view, [action.id])
    case "language":
      return { ...view, translated: {} }
    case "event": {
      const { event, now } = action
      switch (event.type) {
        case "state":
          return { ...view, open: event.open, youtube: event.youtube, translation: event.translation }
        case "messages":
          return due(arrived(view, event.messages, event.spreadMillis, now), now)
        case "hidden":
          return hidden(view, event.ids)
        case "translations":
          return { ...view, translated: { ...view.translated, ...event.texts } }
      }
    }
  }
}

/** When the next held-back message is due; null when none waits. */
export const nextDue = ({ waiting }: ChatView) =>
  waiting.length ? Math.min(...waiting.map(({ due: at }) => at)) : null

/** The text to show of a message: its translation where there is one, else as written. */
export function shownText(view: ChatView, message: LiveChatMessage, original: boolean) {
  const translation = view.translated[message.id]
  return !original && translation ? { text: translation, translated: true } : { text: message.text, translated: false }
}

/** The event names of a room's stream, as the service sends them. */
export const CHAT_EVENTS = ["state", "messages", "hidden", "translations"] as const

/** An event of the stream as the model reads it, or null for one it does not know. */
export function readChatEvent(name: string, data: string): LiveChatEvent | null {
  if (!(CHAT_EVENTS as readonly string[]).includes(name)) return null
  try {
    return { type: name, ...(JSON.parse(data) as object) } as LiveChatEvent
  } catch {
    return null
  }
}

/** How long to wait before the stream is opened again after it closed `failures` times in a row. */
export const reconnectDelay = (failures: number) => Math.min(30_000, 2_000 * 2 ** Math.max(0, failures - 1))
