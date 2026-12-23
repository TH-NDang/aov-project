import assert from "node:assert/strict"
import { test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { NAV_ICONS } from "../src/app/aov-nav-icon"
import { activeNavPage, activeNavTab, NAV_GROUPS, navFor, navPageFor, navPlaces } from "../src/app/nav"

const pages = NAV_GROUPS.flatMap((group) => group.pages)
const EVERYTHING = ["catalog:read", "media:write", "user:read"]

test("an address marks the page it belongs to, by the most specific address above it", () => {
  const page = (pathname: string) => activeNavPage(pathname)?.title
  assert.equal(page("/"), "Hôm nay")
  assert.equal(page("/patch-watch"), "Patch")
  assert.equal(page("/hero/fixture-hero"), "Tướng")
  assert.equal(page("/builds"), "Tướng")
  assert.equal(page("/spells"), "Kho trang bị")
  assert.equal(page("/channel-videos"), "Video")
  assert.equal(page("/tournaments/formats"), "Giải đấu")
  assert.equal(page("/pages/some-team"), "Đội và tuyển thủ")
  assert.equal(page("/live-chats"), "Cộng đồng")
  assert.equal(page("/account"), undefined)
  assert.equal(page("/unknown"), undefined)
})

test("the part of a page follows the query that tells it from its neighbours", () => {
  const tab = (pathname: string, search = "") => activeNavTab(activeNavPage(pathname)!, pathname, search)?.title
  assert.equal(tab("/files"), "Ảnh công khai")
  assert.equal(tab("/files", "?q=dolia"), "Ảnh công khai")
  assert.equal(tab("/files", "?q=dolia&tab=heroes"), "Ảnh tướng")
  assert.equal(tab("/translations", "?view=ui"), "Dịch giao diện")
  assert.equal(tab("/page-requests", "?view=reports"), "Báo cáo")
  assert.equal(tab("/tournaments/formats"), "Thể thức")
  assert.equal(tab("/hero/fixture-hero"), undefined, "Something opened from a part has a head of its own")
})

test("every address of the menu leads back to its own page and part", () => {
  for (const page of pages) {
    const places = page.tabs ?? [page]
    for (const place of places) {
      const { pathname, search } = new URL(place.to, "http://local")
      assert.equal(activeNavPage(pathname), page, place.to)
      if (page.tabs) assert.equal(activeNavTab(page, pathname, search), place, place.to)
    }
  }
})

test("a reader sees only the pages they may open, and no group left empty", () => {
  const titles = (capabilities: string[]) =>
    navFor(capabilities).map((group) => [group.title, group.pages.map((page) => page.title)])
  assert.deepEqual(titles(EVERYTHING).flatMap(([, names]) => names).length, 12)
  assert.deepEqual(titles([]), [
    [undefined, ["Hôm nay"]],
    ["Wiki", ["Video", "Ngôn ngữ"]],
    ["Giải đấu", ["Giải đấu", "Đội và tuyển thủ", "Cộng đồng"]],
  ])
})

test("a page opens at the first part its reader may open", () => {
  const video = pages.find((page) => page.title === "Video")!
  assert.equal(navPageFor(video, ["catalog:read"])?.to, "/videos")
  assert.equal(navPageFor(video, [])?.to, "/channel-videos")
  const community = pages.find((page) => page.title === "Cộng đồng")!
  const parts = (capabilities: string[]) => navPageFor(community, capabilities)?.tabs?.map((tab) => tab.title)
  assert.ok(!parts([])?.includes("Góp ý"))
  assert.ok(parts(["media:write"])?.includes("Góp ý"))
})

test("the command menu lists every part once, with the page it is in, and the account", () => {
  const places = navPlaces(EVERYTHING)
  assert.equal(new Set(places.map((place) => place.to)).size, places.length)
  assert.equal(places.find((place) => place.to === "/builds")?.page, "Tướng")
  assert.ok(places.some((place) => place.to === "/account"))
})

test("every navigation concept draws a shape of its own, and no two pages of the menu share one", () => {
  const shapes = new Set<string>()
  for (const [name, Icon] of Object.entries(NAV_ICONS)) {
    const markup = renderToStaticMarkup(createElement(Icon, { size: 20 }))
    assert.match(markup, /aria-hidden="true"/)
    assert.match(markup, /width="20"/)
    const shape = markup.match(/<path d="([^"]+)"/)?.[1]
    assert.ok(shape, `No shape for ${name}`)
    assert.ok(!shapes.has(shape), `The shape of ${name} is reused for another concept`)
    shapes.add(shape)
  }
  assert.equal(new Set(pages.map((page) => page.icon)).size, pages.length)
})
