import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { act, useRef, type ReactNode } from "react"
import { MemoryRouter } from "react-router"
import { answerMediaQueries, button, click, render, waitFor, withDom, QuietResizeObserver } from "./fixtures/dom"
import { fakeBackend, json } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const backend = fakeBackend(sessionRoutes({ capabilities: ["catalog:read"] }), (request) =>
  request.pathname === "/admin/patch-watch" ? json({ newCount: 3 }) : undefined,
)
const dom = withDom({
  url: "http://localhost/hero",
  globals: () => ({ fetch: backend.fetch, ResizeObserver: QuietResizeObserver }),
})
const WIDE = (query: string) => query.includes("min-width")
const TABLET = () => false
const PHONE = (query: string) => query.includes("max-width")
answerMediaQueries(dom.window, WIDE)
await signIn()

const { barAtTop, followScroll } = await import("../src/app/layout/nav/nav-model")
const { AdminNavProvider } = await import("../src/app/layout/nav/admin-nav")
const { CompactNavigation, SideNavigation } = await import("../src/app/layout/nav/navigation")
const { BackgroundTasksProvider } = await import("../src/app/background-tasks")
const { ThemeProvider } = await import("../src/app/theme")
const { Page, PageHeader } = await import("../src/components/page-header")

beforeEach(() => {
  answerMediaQueries(dom.window, WIDE)
  dom.document.cookie = "sidebar_state=true; path=/"
})

const show = (address: string, children: ReactNode) =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <ThemeProvider>
        <BackgroundTasksProvider>
          <AdminNavProvider>{children}</AdminNavProvider>
        </BackgroundTasksProvider>
      </ThemeProvider>
    </MemoryRouter>,
  )

const menu = () => dom.document.querySelector<HTMLElement>("aside.sdm")!
const overlay = () => dom.document.querySelector<HTMLElement>('[data-slot="sheet-content"][data-state="open"]')
const link = (title: string, scope: ParentNode = dom.document) =>
  [...scope.querySelectorAll<HTMLAnchorElement>("a")].find(
    (entry) => (entry.getAttribute("aria-label") ?? entry.textContent)?.split(",")[0] === title,
  )
const read = (scope: ParentNode) => scope.querySelector('[aria-current="page"]')?.textContent
const ctrlB = () =>
  act(async () => {
    dom.window.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "b", ctrlKey: true, bubbles: true }))
  })

test("the phone bar goes away while reading down and comes back after a short scroll up", () => {
  const scroll = (...tops: number[]) => tops.reduce(followScroll, barAtTop)
  assert.equal(scroll(30, 45).hidden, false, "Near the top the bar stays")
  assert.equal(scroll(100, 112).hidden, true)
  assert.equal(scroll(100, 300, 280).hidden, true, "A small move up keeps reading")
  assert.equal(scroll(100, 300, 280, 260).hidden, false, "A short pull up brings it back")
  assert.equal(scroll(100, 300, 260, 262, 266).hidden, false, "A jitter down does not hide it again")
  assert.equal(scroll(100, 300, 40).hidden, false)
})

test("the menu names every page in one column and marks the one being read", async () => {
  await show("/builds", <SideNavigation />)
  assert.equal(menu().dataset.narrow, undefined)
  assert.equal(read(menu()), "Tướng", "A part marks the page it is in")
  assert.equal(link("Người dùng"), undefined, "Users need user:read")
  await waitFor(() => link("Hôm nay")?.getAttribute("aria-label") === "Hôm nay, 3 bài mới")

  await click(link("Đội và tuyển thủ"), "profiles page")
  assert.equal(read(menu()), "Đội và tuyển thủ")
})

test("Ctrl B leaves only the marks and the choice is remembered", async () => {
  await show("/hero", <SideNavigation />)
  await ctrlB()
  assert.equal(menu().dataset.narrow, "true")
  assert.match(dom.document.cookie, /sidebar_state=false/)
  assert.ok(link("Kho trang bị"), "A mark still tells its page to a screen reader")

  await click(button("Mở rộng menu"), "button that brings the names back")
  assert.equal(menu().dataset.narrow, undefined)
  assert.match(dom.document.cookie, /sidebar_state=true/)
})

test("where the names have no room they open over the page, until a page is picked", async () => {
  answerMediaQueries(dom.window, TABLET)
  await show("/hero", <SideNavigation />)
  assert.equal(menu().dataset.narrow, "true")
  await ctrlB()
  const names = await waitFor(overlay)
  await waitFor(() => dom.document.activeElement === link("Tướng", names), "It starts at the page being read")
  assert.match(dom.document.cookie, /sidebar_state=true/, "The choice of wider screens stays")
  await click(link("Kho trang bị", names), "armory page")
  await waitFor(() => !overlay())
  assert.equal(link("Kho trang bị", menu())?.getAttribute("aria-current"), "page")
})

test("a part shows its page's name with its neighbours", async () => {
  await show(
    "/page-requests?view=reports",
    <Page>
      <PageHeader tabCounts={{ "/posts": 1200 }} />
    </Page>,
  )
  assert.equal(dom.document.querySelector("h1")?.textContent, "Cộng đồng")
  const tabs = dom.document.querySelector('nav[aria-label="Cộng đồng"]')!
  assert.equal(read(tabs), "Báo cáo")
  assert.deepEqual(
    [...tabs.querySelectorAll("a")].map((entry) => entry.textContent),
    ["Bài viết1,200", "Nhận trang", "Báo cáo", "Chat trực tiếp"],
    "Feedback needs media:write",
  )
})

test("on a narrow screen the open part is scrolled into the middle of its strip", async () => {
  const strip = dom.window.HTMLElement.prototype
  Object.defineProperties(strip, {
    clientWidth: { configurable: true, get: () => 300 },
    offsetWidth: { configurable: true, get: () => 100 },
    offsetLeft: { configurable: true, get: () => 600 },
  })
  try {
    await show("/circuits", <PageHeader />)
    assert.equal(dom.document.querySelector('nav[aria-label="Đội và tuyển thủ"]')?.scrollLeft, 500)
  } finally {
    for (const name of ["clientWidth", "offsetWidth", "offsetLeft"]) Reflect.deleteProperty(strip, name)
  }
})

test("something opened from a part keeps a head of its own", async () => {
  await show(
    "/hero/airi",
    <Page>
      <PageHeader title="Airi" />
    </Page>,
  )
  assert.equal(dom.document.querySelector("h1")?.textContent, "Airi")
  assert.equal(dom.document.querySelector("nav"), null)
})

test("the phone bar keeps the pages used most, and all pages behind its last button", async () => {
  answerMediaQueries(dom.window, PHONE)
  await show("/items", <CompactNavigation content={{ current: null }} />)
  const bar = dom.document.querySelector<HTMLElement>(".adm-tabbar")!
  assert.deepEqual(
    [...bar.children].map((entry) => entry.querySelector("span")?.textContent),
    ["Hôm nay", "Patch", "Tướng", "Giải đấu", "Tất cả"],
  )
  const all = [...bar.querySelectorAll("button")].at(-1)!
  assert.equal(all.dataset.current, "true", "A page without a place of its own is under all pages")
  await click(all, "all pages")
  const sheet = await waitFor(() => dom.document.querySelector<HTMLElement>(".adm-sheet"))
  assert.equal(read(sheet), "Kho trang bị")
  await click(link("Ngôn ngữ", sheet), "language page")
  assert.equal(all.getAttribute("aria-expanded"), "false")
})

test("on phones the bar slides away as the reader scrolls down and returns on a short scroll up", async () => {
  answerMediaQueries(dom.window, PHONE)
  function Shell() {
    const content = useRef<HTMLDivElement>(null)
    return (
      <>
        <div ref={content} className="test-content" />
        <CompactNavigation content={content} />
      </>
    )
  }
  await show("/hero", <Shell />)
  const content = dom.document.querySelector<HTMLElement>(".test-content")!
  let top = 0
  Object.defineProperties(content, {
    scrollTop: { configurable: true, get: () => top },
    scrollHeight: { configurable: true, value: 3000 },
    clientHeight: { configurable: true, value: 600 },
  })
  const hidden = () => dom.document.querySelector<HTMLElement>(".adm-tabbar")?.dataset.hidden === "true"
  const scrollTo = async (to: number) => {
    top = to
    await act(async () => {
      content.dispatchEvent(new dom.window.Event("scroll"))
    })
  }
  // The bar's own space comes and goes after each change, so the next scroll waits for it to settle.
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 320)))

  await scrollTo(900)
  assert.equal(hidden(), false, "A page put back where it was left scrolls without the reader")
  content.dispatchEvent(new dom.window.Event("pointerdown"))
  await scrollTo(940)
  assert.equal(hidden(), true)
  await settle()
  await scrollTo(920)
  assert.equal(hidden(), true)
  await scrollTo(880)
  assert.equal(hidden(), false)

  await settle()
  await scrollTo(1000)
  assert.equal(hidden(), true)
  await act(async () => dom.document.querySelector<HTMLButtonElement>(".adm-tab")!.focus())
  assert.equal(hidden(), false, "A keyboard reader reaching the bar sees it")
})
