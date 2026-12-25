import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { act } from "react"
import "fake-indexeddb/auto"
import type { UserProfile } from "../src/features/users/user-api"
import {
  answerConfirm,
  answerMediaQueries,
  button,
  click,
  QuietResizeObserver,
  render,
  type,
  waitFor,
  withDom,
} from "./fixtures/dom"
import { intersectionHarness } from "./fixtures/intersection-observer"
import { fakeBackend, json, noContent, page, type Handler } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"
import { storageSummary } from "./fixtures/storage-summary"

const EVERYTHING = ["catalog:read", "media:write", "user:read", "user:write"]
const SIZE = 20

const person = (index: number, more: Partial<UserProfile> = {}): UserProfile => ({
  id: `user-${index}`,
  displayName: `Person ${index}`,
  biography: "",
  locale: "vi-VN",
  timeZone: "Asia/Ho_Chi_Minh",
  currency: null,
  avatarAssetId: null,
  avatarUrl: null,
  version: 4,
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-02T00:00:00Z",
  ...more,
})
const orphan = (sha256: string) => ({
  sha256,
  sizeBytes: 650_000,
  contentType: "image/jpeg",
  firstPath: `old/${sha256}.jpg`,
  createdAt: "2026-11-20T00:00:00Z",
  state: "READY",
})

let people: UserProfile[], orphans: ReturnType<typeof orphan>[]
let capabilities: string[]
let failing: (request: { method: string; path: string }) => boolean
beforeEach(() => {
  people = [person(0, { displayName: "Lan Anh", biography: "Xem AIC" }), person(1)]
  orphans = [orphan("a"), orphan("b")]
  capabilities = EVERYTHING
  failing = () => false
  backend.requests.length = 0
})

const wiki: Handler = (request) => {
  const { method, pathname, url, body } = request
  if (failing(request)) return json({ code: "PAGE_UNAVAILABLE" }, 503)
  if (pathname === "/admin/users") {
    const search = url.searchParams.get("search") ?? ""
    const at = Number(url.searchParams.get("page"))
    const matching = people.filter(({ displayName }) => displayName.includes(search))
    return page(matching.slice(at * SIZE, (at + 1) * SIZE), {
      page: at,
      size: SIZE,
      totalElements: matching.length,
    })
  }
  const at = people.findIndex(({ id }) => pathname === `/admin/users/${id}`)
  if (at >= 0 && method === "GET") return json(people[at])
  if (at >= 0) {
    const { expectedVersion, ...fields } = body as Partial<UserProfile> & { expectedVersion: number }
    if (expectedVersion !== people[at]!.version) return json({ code: "USER_PROFILE_CONFLICT" }, 409)
    people[at] = { ...people[at]!, ...fields, version: expectedVersion + 1 }
    return json(people[at])
  }
  if (pathname === "/admin/storage/summary") {
    const summary = storageSummary()
    summary.buckets[1]!.orphanFiles = orphans.length
    return json(summary)
  }
  if (pathname === "/admin/storage/sized-copies")
    return json({ enabled: true, widths: [], versions: 0, done: 0, waiting: 0, failed: 0, files: 0, bytes: 0 })
  if (pathname === "/admin/source-objects/orphans") return page(orphans, { size: 50 })
  const gone = /^\/admin\/source-objects\/(\w+)\/delete$/.exec(pathname)?.[1]
  if (gone) {
    orphans = orphans.filter(({ sha256 }) => sha256 !== gone)
    return noContent()
  }
}
const backend = fakeBackend((request) => sessionRoutes({ capabilities })(request), wiki)
const intersections = intersectionHarness()
const dom = withDom({
  url: "http://localhost/system",
  globals: () => ({
    fetch: backend.fetch,
    ResizeObserver: QuietResizeObserver,
    IntersectionObserver: intersections.Observer,
  }),
})

let address = ""
async function open(path = "/system", { phone = false } = {}) {
  answerMediaQueries(dom.window, (query) => /max-width/.test(query) === phone)
  dom.window.HTMLElement.prototype.getBoundingClientRect = () => new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0)
  await signIn()
  const { MemoryRouter, Route, Routes, useLocation } = await import("react-router")
  const { MovedUser, SystemPage } = await import("../src/features/system/system-page")
  function Address() {
    address = useLocation().pathname
    return null
  }
  await render(
    <MemoryRouter initialEntries={[path]}>
      <Address />
      <Routes>
        <Route path="/system/:part?/:userId?" element={<SystemPage />} />
        <Route path="/users/:userId" element={<MovedUser />} />
      </Routes>
    </MemoryRouter>,
  )
}
const rows = () => [...document.querySelectorAll<HTMLAnchorElement>(".sys-row")]
const users = () => rows().filter((row) => row.getAttribute("href")!.includes("/users/"))
const row = (name: string) => rows().find((entry) => entry.textContent?.includes(name))
const heading = () => document.querySelector(".etp-name")?.textContent
const field = <T extends HTMLInputElement | HTMLTextAreaElement>(label: string) =>
  [...document.querySelectorAll("label")]
    .find((entry) => entry.textContent?.startsWith(label))
    ?.querySelector<T>("input, textarea")
const says = (words: string) => !!document.body.textContent?.includes(words)
const writes = () =>
  backend.requests.filter(({ method, pathname }) => method !== "GET" && pathname.startsWith("/admin/"))

test("beside the list the storage opens by itself and says what it means for the month", async () => {
  await open()
  await waitFor(() => says("Đang chiếm chỗ"))
  assert.equal(address, "/system/storage")
  assert.equal(row("Dung lượng")!.getAttribute("aria-current"), "page")
  assert.ok(says("Trong mức miễn phí"))
  assert.ok(says("Lượt ghi tháng này (ước lượng)"))
})

test("files nothing uses go in one step, from the page that counts them", async () => {
  await open()
  await click(await waitFor(() => button("Xem và dọn")), "what can go")
  await click(await waitFor(() => button("Xóa cả 2 tệp")), "all of it")
  assert.deepEqual(writes(), [], "nothing goes before it is confirmed")
  await answerConfirm("Xóa vĩnh viễn")
  await waitFor(() => says("Không có tệp nào thừa."))
  assert.deepEqual(
    writes().map(({ pathname }) => pathname),
    ["/admin/source-objects/a/delete", "/admin/source-objects/b/delete"],
  )
})

test("a file that could not go stays in the list, with what went wrong", async () => {
  failing = ({ path }) => path.includes("/b/delete")
  await open()
  await click(await waitFor(() => button("Xem và dọn")), "what can go")
  await click(await waitFor(() => button("Xóa cả 2 tệp")), "all of it")
  await answerConfirm("Xóa vĩnh viễn")
  await waitFor(() => document.querySelector('[role="dialog"] [role="alert"]'))
  await waitFor(() => !says("old/a.jpg"))
  assert.ok(says("old/b.jpg"))
})

test("a person's profile is changed where it stands, over the version it was read at", async () => {
  await open()
  await click(await waitFor(() => row("Lan Anh")), "the person")
  await waitFor(() => heading() === "Lan Anh")
  assert.equal(button("Lưu"), undefined, "nothing to save yet")
  await type(field("Giới thiệu")!, "Chơi rừng")
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }),
    )
  })
  await waitFor(() => people[0]!.biography === "Chơi rừng")
  assert.equal((writes()[0]!.body as { expectedVersion: number }).expectedVersion, 4)
  await waitFor(() => !document.querySelector(".dbr"), { message: "the bar leaves once it is saved" })
})

test("what was typed can be dropped", async () => {
  await open("/system/users/user-0")
  await type(await waitFor(() => field("Tên hiển thị")), "Lan")
  await click(button("Bỏ"), "dropping it")
  await waitFor(() => !document.querySelector('[role="alertdialog"]') || answerConfirm("Bỏ").then(() => true))
  await waitFor(() => field("Tên hiển thị")!.value === "Lan Anh")
  assert.deepEqual(writes(), [])
})

test("a profile somebody else changed meanwhile keeps what was typed and says so", async () => {
  await open("/system/users/user-0")
  await type(await waitFor(() => field("Giới thiệu")), "Chơi rừng")
  people[0] = { ...people[0]!, version: 5, displayName: "Lan Anh 2" }
  await click(button("Lưu"), "saving")
  await waitFor(() => says("Hồ sơ đã thay đổi ở nơi khác"))
  assert.equal(field("Giới thiệu")!.value, "Chơi rừng")
  assert.equal(people[0]!.biography, "Xem AIC")
})

test("without the right to change people their profile is only read", async () => {
  capabilities = ["catalog:read", "user:read"]
  await open("/system/users/user-0")
  await waitFor(() => says("Xem AIC"))
  assert.equal(document.querySelector(".etp-page input, .etp-page textarea"), null)
  assert.equal(button("Đổi ảnh"), undefined)
})

test("without the right to read people only the storage is there", async () => {
  capabilities = ["catalog:read"]
  await open()
  await waitFor(() => says("Đang chiếm chỗ"))
  assert.equal(rows().length, 1)
  assert.ok(!backend.requests.some(({ pathname }) => pathname === "/admin/users"))
})

test("a long list of people grows as it is scrolled, and a failed page keeps what was there", async () => {
  people = Array.from({ length: 45 }, (_, index) => person(index))
  let failed = false
  failing = ({ path }) => path.includes("page=2") && !failed && (failed = true)
  await open()
  const more = () => document.querySelector<HTMLElement>('[aria-label="Đang tải thêm người dùng"]')
  await waitFor(() => users().length === 20 && !!more() && intersections.observing(more()!))
  await act(async () => intersections.intersect(more()!))
  await waitFor(() => users().length === 40 && !!more() && intersections.observing(more()!))
  await act(async () => intersections.intersect(more()!))
  await click(await waitFor(() => button("Tải lại phần tiếp theo")), "trying again")
  await waitFor(() => users().length === 45)
})

test("many people are found by name on the server", async () => {
  people = Array.from({ length: 45 }, (_, index) => person(index))
  await open()
  const search = await waitFor(() =>
    document.querySelector<HTMLInputElement>('input[aria-label="Tìm người dùng theo tên"]'),
  )
  await type(search, "Person 44")
  await waitFor(() => users().length === 1)
  assert.equal(users()[0]!.getAttribute("href"), "/system/users/user-44?q=Person+44")
  await type(search, "Missing")
  await waitFor(() => says("Không có tên nào khớp."))
})

test("a few people need no search", async () => {
  await open()
  await waitFor(() => users().length === 2)
  assert.equal(document.querySelector('input[aria-label="Tìm người dùng theo tên"]'), null)
})

test("the old address of a person leads here", async () => {
  await open("/users/user-1")
  await waitFor(() => heading() === "Person 1")
  assert.equal(address, "/system/users/user-1")
})

test("on a phone the list comes first and what is opened takes its place", async () => {
  await open("/system", { phone: true })
  await waitFor(() => users().length === 2)
  assert.equal(address, "/system", "nothing opens by itself")
  await click(row("Lan Anh"), "the person")
  await waitFor(() => heading() === "Lan Anh")
  await click(document.querySelector("[data-way-back]"), "the way back")
  await waitFor(() => address === "/system")
})
