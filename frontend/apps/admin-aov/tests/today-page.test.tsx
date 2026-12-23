import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { act } from "react"
import type { PatchNotePost } from "../src/features/patch-watch/patch-watch-api"
import type { RankingDetail } from "../src/features/ranking/ranking-api"
import type { AdminVideo } from "../src/features/videos/video-model"
import { button, click, flush, QuietResizeObserver, render, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page } from "./fixtures/network"
import { snapshot } from "./fixtures/ranking-data"
import { sessionRoutes, signIn } from "./fixtures/session"

const post = (id: string, title: string): PatchNotePost => ({
  id,
  source: "LIENQUAN_VN",
  region: "VN",
  channel: "OFFICIAL",
  url: `https://example.test/${id}`,
  title,
  publishedAt: "2026-12-09T04:00:00Z",
  firstSeenAt: "2026-12-09T04:00:00Z",
  state: "NEW",
  stateChangedAt: null,
  version: 0,
})
const video = (id: string) =>
  ({
    id,
    subjectKind: "SKIN",
    subjectId: "hero",
    subjectKey: "skin",
    purpose: "SKIN_SHOWCASE",
    title: `Video ${id}`,
    url: `https://www.youtube.com/watch?v=${id}`,
    provider: "YOUTUBE",
    providerVideoId: id,
    startSeconds: 0,
    status: "DRAFT",
    version: 0,
  }) as AdminVideo

let posts: PatchNotePost[]
let videos: AdminVideo[]
let refuseVideos: boolean
let snapshots: RankingDetail[]
beforeEach(() => {
  posts = [post("first", "Thông báo A"), post("second", "Thông báo B"), post("third", "Thông báo C")]
  videos = [video("one"), video("two"), video("three")]
  refuseVideos = false
  snapshots = []
})

const waiting = <T extends { state?: string; status?: string }>(rows: T[]) =>
  rows.filter((row) => (row.state ?? row.status) === ("state" in row ? "NEW" : "DRAFT"))
const capabilities = ["catalog:read", "patch:write", "hero:write", "hero:publish"]
const backend = fakeBackend(sessionRoutes({ capabilities }), (request) => {
  const { method, pathname, body } = request
  if (pathname === "/admin/patch-watch")
    return json({ scheduled: true, zone: "Asia/Ho_Chi_Minh", newCount: waiting(posts).length, sources: [] })
  if (pathname === "/admin/patch-watch/posts") return page(waiting(posts))
  if (pathname === "/admin/publication-overview")
    return json({ asOf: "2026-12-22T00:00:00Z", rulesets: [], markets: [], seasons: [], variants: [], releases: [] })
  if (pathname === "/admin/ranking-snapshots") return page(snapshots)
  if (pathname === "/admin/videos") return page(waiting(videos))
  const id = pathname.split("/")[pathname.startsWith("/admin/videos/") ? 3 : 4]
  if (method === "PUT" && pathname.startsWith("/admin/patch-watch/posts/")) {
    posts = posts.map((row) => (row.id === id ? { ...row, ...(body as object), version: row.version + 1 } : row))
    return json(posts.find((row) => row.id === id))
  }
  if (method === "PUT" && pathname.startsWith("/admin/videos/")) {
    if (refuseVideos) return json({ code: "CONFLICT", detail: "Changed elsewhere" }, 409)
    videos = videos.map((row) => (row.id === id ? { ...row, ...(body as object), version: row.version + 1 } : row))
    return json(videos.find((row) => row.id === id))
  }
  return undefined
})
withDom({
  url: "http://localhost/",
  globals: ({ window }) => {
    window.HTMLElement.prototype.scrollIntoView = () => {}
    window.HTMLElement.prototype.scrollTo = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)

async function openPage(address = "/") {
  const { MemoryRouter } = await import("react-router")
  const { TodayPage } = await import("../src/features/today/today-page")
  await render(
    <MemoryRouter initialEntries={[address]}>
      <TodayPage />
    </MemoryRouter>,
  )
  await waitFor(() => rows().length > 0)
}

const rows = () => [...document.querySelectorAll<HTMLElement>("[data-queue-row]")]
const openRow = () => document.querySelector('[data-queue-row][aria-current="true"]')?.textContent ?? ""
async function press(key: string, init: KeyboardEventInit = {}) {
  await act(async () => {
    const target = document.activeElement ?? document.body
    target.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }))
  })
  await flush()
}

test("the page starts on the first queue with work and opens its first entry", async () => {
  await openPage()
  assert.equal(document.querySelector('[aria-pressed="true"]')?.textContent, "Bài cập nhật3")
  assert.match(openRow(), /Thông báo A/)
})

test("Enter handles the open entry and the next one opens by itself", async () => {
  await openPage()
  await press("ArrowDown")
  await press("Enter")
  assert.match(openRow(), /Thông báo C/)
  await waitFor(() => posts[1]!.state === "DONE")
})

test("X puts the open entry aside, and Ctrl Z brings it back open", async () => {
  await openPage()
  await press("x")
  await waitFor(() => posts[0]!.state === "DISMISSED")
  assert.match(openRow(), /Thông báo B/)

  await press("z", { ctrlKey: true })
  await waitFor(() => posts[0]!.state === "NEW" && rows().length === 3)
  assert.match(openRow(), /Thông báo A/)
})

test("ticked videos go up together", async () => {
  await openPage("/?queue=videos")
  await press(" ")
  await press("ArrowDown")
  await press(" ")
  await click(button("Đăng 2"), "Đăng 2")
  await waitFor(() => videos.filter((row) => row.status === "PUBLISHED").length === 2)
  assert.equal(rows().length, 1)
})

test("an entry whose write is refused comes back to the list", async () => {
  await openPage("/?queue=videos")
  refuseVideos = true
  await press("Enter")
  await waitFor(() => rows().length === 3)
  assert.equal(waiting(videos).length, 3)
})

test("a key pressed in a field is not a step of the queue", async () => {
  await openPage("/?queue=videos")
  document.querySelector<HTMLSelectElement>('select[aria-label="Loại mục"]')!.focus()
  await press("x")
  await flush()
  assert.equal(waiting(videos).length, 3)
  assert.equal(rows().length, 3)
})

test("only a snapshot that is not on the Wiki yet is work, with the way to it", async () => {
  snapshots = [snapshot("live", [], { confirmedAt: "2026-12-21T00:00:00Z", needsReviewCount: 4 }), snapshot("new", [])]
  await openPage()
  await click(button("Việc khác"))
  const row = await waitFor(() =>
    [...document.querySelectorAll("a")].find((link) => link.textContent?.includes("Meta tướng")),
  )

  assert.equal(row.getAttribute("href"), "/ranking?snapshot=new")
  assert.match(row.textContent!, /1/)
})
