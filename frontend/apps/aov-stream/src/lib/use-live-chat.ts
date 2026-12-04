import { useEffect, useReducer, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { ApiError } from "./api-client"
import { liveChatApi, liveChatKeys } from "./live-chat-api"
import { CHAT_EVENTS, chatReducer, emptyChat, nextDue, readChatEvent, reconnectDelay } from "./live-chat-model"

/** A YouTube video id, the only kind of broadcast with a room so far. */
export const chatVideo = (video: string | null | undefined) =>
  video && /^[A-Za-z0-9_-]{11}$/.test(video) ? video : null

/** The room of a broadcast: whether the site has one for it. 404 is an answer, not a failure to retry. */
export function useChatRoom(video: string | null) {
  return useQuery({
    queryKey: liveChatKeys.room(video ?? ""),
    queryFn: ({ signal }) => liveChatApi.room(video!, signal),
    enabled: !!video,
    staleTime: 30_000,
    retry: (failures, error) => !(error instanceof ApiError && error.status === 404) && failures < 2,
  })
}

/** Whether a room is known not to exist for the video, so the place kept for it can go. */
export const chatMissing = (room: ReturnType<typeof useChatRoom>) =>
  room.error instanceof ApiError && room.error.status === 404

/**
 * Follows the chat of a broadcast (ADR-046): its latest messages first, then what comes over its event stream, which is
 * opened again whenever it closes. `locale` asks for the messages in that language; null reads them as written.
 */
export function useLiveChat(video: string, locale: string | null) {
  const room = useChatRoom(video)
  const [view, dispatch] = useReducer(chatReducer, emptyChat)
  const [connected, setConnected] = useState(false)
  const [own, setOwn] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    if (room.data) dispatch({ kind: "room", room: room.data })
  }, [room.data])

  const ready = !!room.data
  useEffect(() => {
    if (!ready || typeof EventSource === "undefined") return
    dispatch({ kind: "language" })
    let source: EventSource | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    const open = () => {
      source = new EventSource(liveChatApi.eventsUrl(video, locale))
      source.onopen = () => {
        failures = 0
        setConnected(true)
      }
      for (const name of CHAT_EVENTS) {
        source.addEventListener(name, (message) => {
          const event = readChatEvent(name, (message as MessageEvent<string>).data)
          if (event) dispatch({ kind: "event", event, now: Date.now() })
        })
      }
      // The browser opens a dropped stream again on its own; one the service refused stays closed.
      source.onerror = () => {
        setConnected(false)
        if (source?.readyState !== EventSource.CLOSED) return
        source.close()
        failures += 1
        timer = setTimeout(open, reconnectDelay(failures))
      }
    }
    open()
    return () => {
      clearTimeout(timer)
      source?.close()
      setConnected(false)
    }
  }, [ready, video, locale])

  const due = nextDue(view)
  useEffect(() => {
    if (due == null) return
    const timer = setTimeout(() => dispatch({ kind: "tick", now: Date.now() }), Math.max(0, due - Date.now()))
    return () => clearTimeout(timer)
  }, [due])

  const write = useMutation({
    mutationFn: (text: string) => liveChatApi.write(video, text),
    onSuccess: (message) => {
      setOwn((ids) => new Set(ids).add(message.id))
      dispatch({ kind: "written", message })
    },
    meta: { silent: true },
  })
  const remove = useMutation({
    mutationFn: (id: string) => liveChatApi.remove(id),
    onSuccess: (_, id) => dispatch({ kind: "removed", id }),
    meta: { silent: true },
  })

  return {
    room,
    view,
    connected,
    write,
    remove,
    /** Whether the reader wrote the message during this visit, and can take it down. */
    mine: (id: string) => own.has(id),
    translatable: (language: string) => !!room.data?.translationLocales.includes(language) && view.translation,
  }
}
