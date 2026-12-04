import assert from "node:assert/strict"
import { test } from "node:test"
import type { LiveChatMessage } from "@aov/community-contracts"
import {
  chatReducer,
  emptyChat,
  nextDue,
  readChatEvent,
  reconnectDelay,
  SHOWN_AT_MOST,
  type ChatView,
} from "../src/lib/live-chat-model.ts"

const message = (id: string, source: LiveChatMessage["source"] = "SITE"): LiveChatMessage => ({
  id,
  source,
  authorName: "Viewer",
  authorAvatarUrl: null,
  authorId: null,
  authorProfileKey: null,
  badges: [],
  text: `message ${id}`,
  at: "2026-12-04T10:00:00Z",
  paid: null,
})
const ids = (view: ChatView) => view.lines.map(({ id }) => id)
const batch = (view: ChatView, messages: LiveChatMessage[], spreadMillis: number, now: number) =>
  chatReducer(view, { kind: "event", event: { type: "messages", messages, spreadMillis }, now })

test("the room's latest messages come first and a message is never shown twice", () => {
  const room = { platform: "youtube", videoId: "zrmBrMzQbJ0", open: true, youtube: "ON" as const }
  let view = chatReducer(emptyChat, {
    kind: "room",
    room: { ...room, translation: false, translationLocales: [], messages: [message("a"), message("b")] },
  })
  view = batch(view, [message("b"), message("c")], 0, 0)

  assert.deepEqual(ids(view), ["a", "b", "c"])
  assert.equal(view.open, true)
  assert.equal(view.youtube, "ON")
})

test("a batch of YouTube comes in bit by bit over its spread, the first at once", () => {
  const youtube = ["1", "2", "3", "4"].map((id) => message(id, "YOUTUBE"))
  let view = batch(emptyChat, youtube, 12_000, 1_000)

  assert.deepEqual(ids(view), ["1"])
  assert.equal(nextDue(view), 4_000)
  view = chatReducer(view, { kind: "tick", now: 7_000 })
  assert.deepEqual(ids(view), ["1", "2", "3"])
  view = chatReducer(view, { kind: "tick", now: 10_000 })
  assert.deepEqual(ids(view), ["1", "2", "3", "4"])
  assert.equal(nextDue(view), null)
})

test("a message of the site does not wait for the YouTube batch before it", () => {
  let view = batch(emptyChat, [message("1", "YOUTUBE"), message("2", "YOUTUBE")], 12_000, 0)
  view = batch(view, [message("site")], 0, 1_000)

  assert.deepEqual(ids(view), ["1", "site"])
  assert.equal(view.waiting.length, 1)
})

test("a new YouTube batch lets in what still waited of the one before", () => {
  let view = batch(emptyChat, [message("1", "YOUTUBE"), message("2", "YOUTUBE")], 12_000, 0)
  view = batch(view, [message("3", "YOUTUBE"), message("4", "YOUTUBE")], 12_000, 11_000)

  assert.deepEqual(ids(view), ["1", "2", "3"])
  assert.deepEqual(
    view.waiting.map(({ message: { id } }) => id),
    ["4"],
  )
})

test("a hidden message leaves the screen and never comes back", () => {
  let view = batch(emptyChat, [message("a"), message("b")], 0, 0)
  view = chatReducer(view, { kind: "event", event: { type: "hidden", ids: ["a"] }, now: 0 })
  view = batch(view, [message("a")], 0, 0)

  assert.deepEqual(ids(view), ["b"])
})

test("translations gather by message and start over with another language", () => {
  let view = chatReducer(emptyChat, {
    kind: "event",
    event: { type: "translations", locale: "en-US", texts: { a: "Carry the team" } },
    now: 0,
  })
  assert.equal(view.translated.a, "Carry the team")

  view = chatReducer(view, { kind: "language" })
  assert.deepEqual(view.translated, {})
})

test("the screen keeps the newest messages only", () => {
  const many = Array.from({ length: SHOWN_AT_MOST + 5 }, (_, index) => message(String(index)))
  const view = batch(emptyChat, many, 0, 0)

  assert.equal(view.lines.length, SHOWN_AT_MOST)
  assert.equal(view.lines[0]!.id, "5")
})

test("events of the stream are read by their name, and unknown ones are left out", () => {
  assert.deepEqual(readChatEvent("hidden", '{"ids":["a"]}'), { type: "hidden", ids: ["a"] })
  assert.equal(readChatEvent("other", "{}"), null)
  assert.equal(readChatEvent("state", "not json"), null)
})

test("a refused stream is opened again later each time, up to half a minute", () => {
  assert.equal(reconnectDelay(1), 2_000)
  assert.equal(reconnectDelay(3), 8_000)
  assert.equal(reconnectDelay(10), 30_000)
})
