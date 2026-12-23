import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { createMemoryRouter, RouterProvider } from "react-router"
import type { BadgeGroup } from "../src/features/media/api/skin-badge-groups-api"
import type { SkinBadgeRecord } from "../src/features/media/api/skin-badges-api"
import {
  answerMediaQueries,
  button,
  choose,
  click,
  QuietResizeObserver,
  render,
  waitFor,
  withDom,
} from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const group = (id: string | null, name: string) =>
  ({
    id,
    code: id ?? "__ungrouped",
    kind: "RANK",
    version: 1,
    translations: [],
    displayName: name,
  }) as unknown as BadgeGroup
const badge = (id: string, groupId: string | null, name: string) =>
  ({
    id,
    code: `${id}-code`,
    kind: "RARITY",
    groupId,
    version: 7,
    translations: [
      { locale: "vi-VN", displayName: name, iconAssetId: null },
      { locale: "en-US", displayName: `English ${id}`, iconAssetId: null },
    ],
    displayName: name,
    actualLocale: "vi-VN",
    fallbackApplied: false,
    iconAssetId: null,
    skinCount: 2,
  }) as SkinBadgeRecord
const groups = [group("a", "Bậc A"), group("empty", "Bậc trống"), group(null, "")]

let badges: SkinBadgeRecord[]
const answer = ({ method, pathname, body }: ApiRequest) => {
  if (pathname === "/admin/rulesets") return json([{ id: "rule", code: "aov-standard" }])
  if (pathname === "/admin/skin-badge-groups") return page(groups)
  if (pathname === "/admin/skin-badges") return page(badges)
  if (pathname === "/regions") return json([])
  if (pathname.endsWith("/skins"))
    return page([
      { heroId: "airi", heroName: "Airi", revisionId: "r", skinKey: "kiemono", skinName: "Kiemono", artAssetId: null },
    ])
  if (method === "PUT" && pathname === "/admin/skin-badges/limited/group") {
    const { groupId } = body as { groupId: string | null }
    badges = badges.map((one) => (one.id === "limited" ? { ...one, groupId, version: one.version + 1 } : one))
    return json(badges[0])
  }
}
const backend = fakeBackend(sessionRoutes({ capabilities: ["hero:write"] }), answer)
withDom({
  url: "http://localhost/skins/badges",
  globals: (window) => {
    answerMediaQueries(window, () => true)
    window.HTMLElement.prototype.scrollIntoView = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)
beforeEach(() => {
  badges = [badge("limited", null, "A Hữu hạn"), badge("plain", "a", "Thường")]
  backend.requests.length = 0
})

async function listed(query = "") {
  const { groupBadges } = await import("../src/features/media/components/badges/badge-library")
  return groupBadges(groups, badges, query).map((own) => [own.name, own.badges.map((one) => one.id)])
}
async function open(address = "/skins/badges") {
  const { BadgeLibraryPage } = await import("../src/features/media/pages/badge-library-page")
  const router = createMemoryRouter([{ path: "/skins/badges", element: <BadgeLibraryPage /> }], {
    initialEntries: [address],
  })
  await render(<RouterProvider router={router} />)
  await waitFor(() => document.querySelector("article h2"), "A badge stands beside the wall")
  return router
}
const section = (name: string) => document.querySelector<HTMLElement>(`section[aria-label="${name}"]`)
const pane = () => document.querySelector<HTMLElement>("article")!

test("badges stand by group, empty groups included, and the ones in no group come last", async () => {
  assert.deepEqual(await listed(), [
    ["Bậc A", ["plain"]],
    ["Bậc trống", []],
    ["Chưa phân nhóm", ["limited"]],
  ])
})

test("a badge of a group that is gone counts as one without a group", async () => {
  badges = [badge("orphan", "deleted", "Cũ")]

  assert.deepEqual((await listed()).slice(2), [["Chưa phân nhóm", ["orphan"]]])
})

test("a search finds a badge by its name in any language, and a whole group by the name of the group", async () => {
  assert.deepEqual(await listed("english limited"), [["Chưa phân nhóm", ["limited"]]])
  assert.deepEqual(await listed("bac a"), [["Bậc A", ["plain"]]])
})

test("the page opens beside its first badge with the skins that wear it", async () => {
  const router = await open()

  assert.equal(pane().querySelector("h2")?.textContent, "Thường")
  assert.equal(new URLSearchParams(router.state.location.search).get("badge"), "plain")
  await waitFor(() => pane().querySelector('a[href="/hero/airi?tab=skins&skin=kiemono"]'))
})

test("choosing another group moves the badge at once", async () => {
  await open("/skins/badges?badge=limited")

  await choose(pane().querySelector("select")!, "a")
  await waitFor(() => section("Bậc A")?.textContent?.includes("A Hữu hạn"))

  const write = backend.requests.find(({ method }) => method === "PUT")
  assert.deepEqual(write?.body, { expectedVersion: 7, groupId: "a" })
})

test("a badge added from a group starts in that group", async () => {
  await open()

  await click(button("Thêm nhãn vào Bậc A"))
  const select = await waitFor(() => document.querySelector<HTMLSelectElement>('select[aria-label="Nhóm nhãn"]'))

  await waitFor(() => select.value === "a")
})
