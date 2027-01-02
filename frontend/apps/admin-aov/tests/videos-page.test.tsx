import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { act } from "react"
import type { ChannelVideo } from "../src/features/channel-videos/channel-videos-api"
import type { AdminVideo } from "../src/features/videos/video-model"
import { button, click, flush, QuietResizeObserver, render, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const wikiVideo = (id: string, status: AdminVideo["status"]) =>
  ({
    id,
    subjectKind: "SKIN",
    subjectId: "airi",
    subjectKey: "kiemono",
    purpose: "SKIN_SHOWCASE",
    title: `Video ${id}`,
    url: `https://www.youtube.com/watch?v=${id}`,
    provider: "YOUTUBE",
    providerVideoId: id,
    startSeconds: 0,
    status,
    origin: "MANUAL",
    version: 0,
  }) as AdminVideo
const channelVideo = (id: string, title: string, over: Partial<ChannelVideo> = {}): ChannelVideo => ({
  id,
  version: 0,
  youtubeId: `yt-${id}`,
  form: "VIDEO",
  category: "SKIN",
  categoryByEditor: false,
  heroIds: [],
  heroesByEditor: false,
  status: "PUBLISHED",
  title,
  publishedAt: "2026-12-20T05:00:00Z",
  durationSeconds: 60,
  viewCount: 10,
  goneAt: null,
  channelId: "ch",
  channelTitle: "Garena",
  createdAt: "2026-12-20T05:00:00Z",
  playerView: false,
  playerMatch: null,
  matchByEditor: false,
  ...over,
})
const subjects = [
  { kind: "HERO", id: "airi", key: null, code: "airi", name: "Airi", aliases: [] },
  { kind: "SKIN", id: "airi", key: "kiemono", code: "kiemono", name: "Bạch Kiemono", aliases: [] },
]
const heroes = ["Airi", "Nakroth"].map((name) => ({ id: name.toLowerCase(), code: name.toLowerCase(), name }))

let wiki: AdminVideo[]
let channel: ChannelVideo[]
beforeEach(() => {
  wiki = [wikiVideo("a", "PUBLISHED"), wikiVideo("b", "PUBLISHED"), wikiVideo("c", "HIDDEN"), wikiVideo("d", "DRAFT")]
  channel = [
    channelVideo("one", "Trang phục Bạch Kiemono"),
    channelVideo("two", "Chung kết", { category: "ESPORTS" }),
    channelVideo("three", "Nakroth đi rừng", { category: "GUIDE", heroIds: ["nakroth"] }),
  ]
  backend.requests.length = 0
})

function community({ method, pathname, url, body }: ApiRequest) {
  const filters = url.searchParams
  if (pathname === "/admin/video-channels") return json([])
  if (pathname === "/admin/videos")
    return page(
      channel.filter(
        (video) =>
          video.status === filters.get("status") &&
          (!filters.get("untagged") || (!video.heroIds.length && !video.heroesByEditor)),
      ),
      { size: 30 },
    )
  if (pathname === "/admin/videos/bulk") {
    const { ids, status } = body as { ids: string[]; status: ChannelVideo["status"] }
    channel = channel.map((video) =>
      ids.includes(video.id) ? { ...video, status, version: video.version + 1 } : video,
    )
    return json({ changed: ids.length })
  }
  const video = channel.find((row) => pathname === `/admin/videos/${row.id}`)
  if (method !== "PUT" || !video) return undefined
  const edit = body as { expectedVersion: number; automatic: boolean } & Partial<ChannelVideo>
  if (edit.expectedVersion !== video.version) return json({ code: "CONFLICT", detail: "Changed elsewhere" }, 409)
  const saved: ChannelVideo = {
    ...video,
    ...(edit.automatic && { category: "SKIN", categoryByEditor: false, heroIds: [], heroesByEditor: false }),
    ...(edit.category && { category: edit.category, categoryByEditor: true }),
    ...(edit.heroIds && { heroIds: edit.heroIds, heroesByEditor: true }),
    version: video.version + 1,
  }
  channel = channel.map((row) => (row.id === saved.id ? saved : row))
  return json(saved)
}

const EDITOR = {
  capabilities: ["catalog:read", "hero:write", "hero:publish"],
  communityCapabilities: ["tournament:read", "tournament:write", "tournament:publish"],
}
let rights = EDITOR
const backend = fakeBackend(
  (request) => sessionRoutes(rights)(request),
  (request) => {
    if (request.service === "community") return community(request)
    const { method, pathname, url, body } = request
    if (pathname === "/heroes") return json({ page: { items: heroes, page: 0, size: 100, totalElements: 2 } })
    if (pathname === "/admin/videos/subjects") return json({ items: subjects })
    if (pathname === "/admin/publication-overview") return json({ variants: [] })
    if (pathname === "/admin/videos")
      return page(
        wiki.filter((video) => video.status === url.searchParams.get("status")),
        { size: 30 },
      )
    const video = wiki.find((row) => pathname === `/admin/videos/${row.id}`)
    if (method !== "PUT" || !video) return undefined
    const saved = { ...video, ...(body as object), version: video.version + 1 }
    wiki = wiki.map((row) => (row.id === saved.id ? saved : row))
    return json(saved)
  },
)
withDom({
  url: "http://localhost/videos",
  globals: ({ window }) => {
    window.HTMLElement.prototype.scrollIntoView = () => {}
    window.HTMLElement.prototype.scrollTo = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)

async function openPage(address: string) {
  const { MemoryRouter, Route, Routes } = await import("react-router")
  const { VideosPage } = await import("../src/features/videos/videos-page")
  await render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/videos" element={<VideosPage part="waiting" />} />
        <Route path="/videos/live" element={<VideosPage part="live" />} />
      </Routes>
    </MemoryRouter>,
  )
  await waitFor(() => rows().length > 0)
}

const rows = () => [...document.querySelectorAll<HTMLElement>("[data-queue-row]")]
const openRow = () => document.querySelector('[data-queue-row][aria-current="true"]')?.textContent ?? ""
const lists = (service: string) =>
  backend.requests.filter(
    (request) =>
      request.service === service &&
      request.pathname === "/admin/videos" &&
      request.url.searchParams.get("size") === "30",
  )
const edits = () => backend.requests.filter(({ method }) => method === "PUT").map(({ body }) => body)
async function press(key: string, init: KeyboardEventInit = {}) {
  await act(async () => {
    const target = document.activeElement ?? document.body
    target.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }))
  })
  await flush()
}
async function choose(select: HTMLSelectElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")!.set!.call(select, value)
    select.dispatchEvent(new window.Event("change", { bubbles: true }))
  })
  await flush()
}

test("the waiting part reads its filters from the link, so a reload keeps them", async () => {
  await openPage("/videos?kind=SKIN&q=airi")
  const { searchParams } = lists("wiki")[0]!.url
  assert.deepEqual(
    [searchParams.get("status"), searchParams.get("subjectKind"), searchParams.get("q")],
    ["DRAFT", "SKIN", "airi"],
  )
  assert.equal(document.querySelector<HTMLInputElement>('input[type="search"]')?.value, "airi")
})

test("an old link to the videos of another status opens them where they are now", async () => {
  await openPage("/videos?status=HIDDEN&kind=SKIN")
  assert.equal(rows().length, 1)
  assert.match(openRow(), /Video c/)
  assert.ok(button("Hiện lại"))
})

test("X takes a video off the Wiki, and Ctrl Z puts it back", async () => {
  await openPage("/videos/live")
  await press("x")
  await waitFor(() => wiki[0]!.status === "HIDDEN")
  assert.match(openRow(), /Video b/)
  await press("z", { ctrlKey: true })
  await waitFor(() => wiki[0]!.status === "PUBLISHED" && rows().length === 2)
})

test("another purpose for the ticked videos leaves them in the list", async () => {
  await openPage("/videos/live")
  await press(" ")
  await press("ArrowRight")
  await press(" ")
  await choose(document.querySelector('[aria-label="Đổi loại các video đã chọn"]')!, "SKIN_TRAILER")
  await waitFor(() => wiki.filter((video) => video.purpose === "SKIN_TRAILER").length === 2)
  assert.equal(rows().length, 2)
})

test("a video that names a skin is given its hero by Enter, and the next one opens", async () => {
  await openPage("/videos/live?source=channels&untagged=1")
  await waitFor(() => /Gợi ý: Airi/.test(openRow()))
  await press("Enter")
  await waitFor(() => channel[0]!.heroIds[0] === "airi")
  assert.match(openRow(), /Chung kết/)
})

test("a video about no hero is said to be so by X, and stops waiting for one", async () => {
  await openPage("/videos/live?source=channels&untagged=1")
  await press("ArrowRight")
  await press("x")
  await waitFor(() => channel[1]!.heroesByEditor)
  assert.deepEqual(channel[1]!.heroIds, [])
  await waitFor(() => rows().length === 1)
})

test("the ticked videos with a suggestion take it together, and the others stay", async () => {
  await openPage("/videos/live?source=channels&untagged=1")
  await waitFor(() => /Gợi ý: Airi/.test(openRow()))
  await click(document.querySelector(".que-all [role=checkbox]"), "all of them")
  await click(button("Gắn theo gợi ý 1"), "the suggestion")
  await waitFor(() => channel[0]!.heroIds[0] === "airi")
  assert.equal(rows().length, 1)
  assert.match(openRow(), /Chung kết/)
})

test("two quick corrections of a video are written one on the other", async () => {
  await openPage("/videos/live?source=channels")
  const category = () => document.querySelector<HTMLSelectElement>("dl select")!
  await choose(category(), "LORE")
  await choose(category(), "GUIDE")
  await waitFor(() => channel[0]!.version === 2)
  assert.equal(channel[0]!.category, "GUIDE")
  assert.equal(rows().length, 3)
  assert.equal(category().value, "GUIDE")
})

test("taking a correction back hands the video to its title again", async () => {
  await openPage("/videos/live?source=channels")
  await choose(document.querySelector<HTMLSelectElement>("dl select")!, "LORE")
  await waitFor(() => channel[0]!.categoryByEditor)
  await press("z", { ctrlKey: true })
  await waitFor(() => !channel[0]!.categoryByEditor)
  assert.deepEqual(edits().at(-1), { expectedVersion: 1, automatic: true })
})

test("videos of the channels are hidden together in one request", async () => {
  await openPage("/videos/live?source=channels")
  await press(" ")
  await press("ArrowRight")
  await press(" ")
  await click(button("Ẩn 2"), "Ẩn 2")
  await waitFor(() => channel.filter((video) => video.status === "HIDDEN").length === 2)
  assert.equal(edits().length, 0)
  assert.equal(rows().length, 1)
})

test("an account that reads only the channels starts on them", async () => {
  const { verifySession } = await import("../src/app/auth/session")
  const signInAs = (next: typeof rights) =>
    act(async () => {
      rights = next
      await verifySession()
    })
  await signInAs({ capabilities: [], communityCapabilities: ["tournament:read"] })
  try {
    await openPage("/videos/live")
    assert.equal(button("Của Wiki"), undefined)
    assert.match(openRow(), /Bạch Kiemono/)
    assert.equal(document.querySelector<HTMLSelectElement>("dl select")!.disabled, true)
  } finally {
    await signInAs(EDITOR)
  }
})
