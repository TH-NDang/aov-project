import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import { act } from "react"
import { MemoryRouter } from "react-router"
import type { LiveChatMessage, LiveChatModeratedMessage } from "@aov/community-contracts"
import { answerConfirm, button, click, render, type, waitFor, withDom } from "./fixtures/dom"

withDom({ url: "http://localhost:5175/live-chats" })

const { tournamentApi } = await import("../src/features/tournaments/api/tournament-api")
const { liveChatApi } = await import("../src/features/community/api/live-chat-api")
const { LiveChatModeration } = await import("../src/features/community/components/live-chat-moderation")

const original = { me: tournamentApi.me, ...liveChatApi }
afterEach(() => {
  tournamentApi.me = original.me
  Object.assign(liveChatApi, {
    followed: original.followed,
    messages: original.messages,
    moderate: original.moderate,
    mute: original.mute,
  })
})

const VIDEO = "dQw4w9WgXcQ"
const message = (id: string, authorName: string, text: string, at: string): LiveChatMessage => ({
  id,
  source: "SITE",
  authorName,
  authorAvatarUrl: null,
  authorId: null,
  authorProfileKey: null,
  badges: [],
  text,
  at,
  paid: null,
})
const allowed = (capabilities: string[]) => {
  tournamentApi.me = async () => ({ capabilities }) as never
}
const text = () => document.body.textContent ?? ""

test("a reader who cannot publish is told why instead of seeing the rooms", async () => {
  allowed(["tournament:read"])
  liveChatApi.followed = async () => assert.fail("rooms are not asked for")
  await render(
    <MemoryRouter>
      <LiveChatModeration />
    </MemoryRouter>,
  )
  await waitFor(() => text().includes("Bạn cần quyền duyệt nội dung"), "the refusal shows")
})

test("a moderator opens a followed room, hides a message and mutes its writer after confirming", async () => {
  allowed(["tournament:read", "tournament:publish"])
  const rows: LiveChatModeratedMessage[] = [
    { message: message("m1", "Quân", "Chào cả nhà", "2026-12-04T05:00:00Z"), hiddenAt: null, authorMutedUntil: null },
    { message: message("m2", "Lan", "Team đỏ thắng", "2026-12-04T05:01:00Z"), hiddenAt: null, authorMutedUntil: null },
  ]
  const calls: string[] = []
  liveChatApi.followed = async () => [{ platform: "youtube", videoId: VIDEO, viewers: 42 }]
  liveChatApi.messages = async (video) => {
    calls.push(`messages ${video}`)
    return rows
  }
  liveChatApi.moderate = async (id, hidden) => {
    calls.push(`moderate ${id} ${hidden}`)
  }
  liveChatApi.mute = async (id, hours, reason) => {
    calls.push(`mute ${id} ${hours} ${reason}`)
    return { until: null }
  }
  await render(
    <MemoryRouter>
      <LiveChatModeration />
    </MemoryRouter>,
  )

  await click(await waitFor(() => button(VIDEO)), "the followed room")
  const list = await waitFor(() => document.querySelector("ol"), "the room's messages show")
  assert.deepEqual(
    [...list.querySelectorAll("li")].map((row) => row.querySelector("b")?.textContent),
    ["Lan", "Quân"],
    "the newest message comes first",
  )
  assert.ok(calls.includes(`messages ${VIDEO}`))

  const quan = list.querySelectorAll("li")[1]!
  await click(button("Ẩn", quan), "hide")
  await waitFor(() => calls.includes("moderate m1 true"), "the message is hidden")

  const menu = button("Khóa chat", quan)
  assert.ok(menu, "the writer can be muted")
  await act(async () => {
    menu.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  })
  const day = await waitFor(() =>
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (item) => item.textContent?.trim() === "Khóa 1 ngày",
    ),
  )
  await click(day, "mute for a day")
  await answerConfirm("Hủy")
  assert.ok(!calls.some((call) => call.startsWith("mute")), "a refused question mutes nobody")

  await act(async () => {
    menu.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  })
  await click(
    await waitFor(() =>
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
        (item) => item.textContent?.trim() === "Khóa 1 ngày",
      ),
    ),
    "mute for a day",
  )
  await answerConfirm("Khóa 1 ngày")
  await waitFor(() => calls.includes("mute m1 24 null"), "the writer is muted for 24 hours")
})

test("a typed link opens its room, and a muted writer can be let back", async () => {
  allowed(["tournament:read", "tournament:publish"])
  const calls: string[] = []
  liveChatApi.followed = async () => []
  liveChatApi.messages = async (video) => {
    calls.push(`messages ${video}`)
    return [
      {
        message: message("m3", "Huy", "Spam", "2026-12-04T06:00:00Z"),
        hiddenAt: "2026-12-04T06:01:00Z",
        authorMutedUntil: "2026-12-05T06:01:00Z",
      },
    ]
  }
  liveChatApi.mute = async (id, hours) => {
    calls.push(`mute ${id} ${hours}`)
    return { until: null }
  }
  await render(
    <MemoryRouter>
      <LiveChatModeration />
    </MemoryRouter>,
  )
  await waitFor(() => text().includes("Chưa có phòng nào đang mở"), "no room is followed")

  const field = document.querySelector<HTMLInputElement>('input[aria-label="Link hoặc mã video YouTube"]')
  assert.ok(field)
  await type(field, `https://www.youtube.com/live/${VIDEO}?si=share`)
  await act(async () => {
    field.form!.requestSubmit()
  })
  await waitFor(() => calls.includes(`messages ${VIDEO}`), "the typed room opens")
  await waitFor(() => text().includes("Đã ẩn") && text().includes("Bị khóa tới"), "the row shows its state")
  assert.ok(button("Hiện lại"), "a hidden message can be shown again")

  await click(button("Bỏ khóa"), "unmute")
  await waitFor(() => calls.includes("mute m3 0"), "the writer can chat again")
})
