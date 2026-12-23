import assert from "node:assert/strict"
import { before, test } from "node:test"
import type { ReactNode } from "react"
import { MemoryRouter } from "react-router"
import type { Request } from "@/lib/api/publishing-api"
import {
  badgeGroupKeys,
  createSkinBadgeGroupsApi,
  type BadgeGroup,
} from "../src/features/media/api/skin-badge-groups-api"
import type { SkinBadgeRecord } from "../src/features/media/api/skin-badges-api"
import {
  answerMediaQueries,
  button,
  choose,
  click,
  QuietResizeObserver,
  render,
  type,
  waitFor,
  withDom,
} from "./fixtures/dom"
import { fakeBackend } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const backend = fakeBackend(sessionRoutes({ capabilities: ["hero:write"] }))
withDom({
  globals: (window) => {
    answerMediaQueries(window, () => true)
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)

const rank: BadgeGroup = {
  id: "rank-a",
  code: "rank-a",
  kind: "RANK",
  version: 3,
  translations: [{ locale: "vi-VN", displayName: "A" }],
  displayName: "A",
  actualLocale: "vi-VN",
  fallbackApplied: false,
  badgeCount: 2,
  matchedByGroup: false,
}
const theme: BadgeGroup = {
  ...rank,
  id: "theme-aic",
  code: "aic",
  kind: "THEME",
  version: 5,
  translations: [
    { locale: "vi-VN", displayName: "Giải đấu AIC" },
    { locale: "en-US", displayName: "AIC Tournament" },
  ],
  displayName: "Giải đấu AIC",
  badgeCount: 1,
}
const badge: SkinBadgeRecord = {
  id: "badge-a",
  code: "a-limited",
  kind: "RARITY",
  groupId: rank.id,
  version: 7,
  translations: [{ locale: "vi-VN", displayName: "A Hữu hạn", iconAssetId: null }],
  displayName: "A Hữu hạn",
  actualLocale: "vi-VN",
  fallbackApplied: false,
  iconAssetId: null,
  skinCount: 1,
}
test("badge group APIs isolate group filters and locales, and send versioned metadata and move commands", async () => {
  const calls: { path: string; init?: RequestInit }[] = []
  const api = createSkinBadgeGroupsApi(async <T,>(path: string, init?: RequestInit) => {
    calls.push({ path, init })
    return {} as T
  })
  const abort = new AbortController()
  await api.groups("en-US", " AIC ", 2, abort.signal)
  assert.deepEqual(Object.fromEntries(new URL(calls[0].path, "http://fixture").searchParams), {
    locale: "en-US",
    q: "AIC",
    page: "2",
    size: "20",
  })
  assert.equal(calls[0].init?.signal, abort.signal)
  await api.badges(theme.id, "rule", "en-US", " limited ", 1)
  let params = new URL(calls[1].path, "http://fixture").searchParams
  assert.equal(params.get("groupId"), theme.id)
  assert.equal(params.has("ungrouped"), false)
  assert.equal(params.get("q"), "limited")
  assert.equal(params.get("page"), "1")
  await api.badges(null, "", "vi-VN", "", 0)
  params = new URL(calls[2].path, "http://fixture").searchParams
  assert.equal(params.get("ungrouped"), "true")
  assert.equal(params.has("groupId"), false)
  assert.equal(params.has("rulesetId"), false)
  await api.save({ code: "immutable", kind: "THEME", translations: theme.translations }, theme)
  assert.equal(calls[3].path, "/admin/skin-badge-groups/theme-aic")
  assert.deepEqual(JSON.parse(String(calls[3].init?.body)), {
    expectedVersion: 5,
    kind: "THEME",
    translations: theme.translations,
  })
  await api.moveBadge(badge, null)
  assert.equal(calls[4].path, "/admin/skin-badges/badge-a/group")
  assert.deepEqual(JSON.parse(String(calls[4].init?.body)), { expectedVersion: 7, groupId: null })
  assert.notDeepEqual(
    badgeGroupKeys.badges(rank.id, "rule", "vi-VN", ""),
    badgeGroupKeys.badges(theme.id, "rule", "vi-VN", ""),
  )
  assert.notDeepEqual(badgeGroupKeys.list("vi-VN", ""), badgeGroupKeys.list("en-US", ""))
})

const slice = <T,>(items: T[]) => ({ items, page: 0, size: 20, totalElements: items.length })

/** Answers the reads of the editors and keeps what they save. */
function saving() {
  const writes: { path: string; body: Record<string, unknown> }[] = []
  const request: Request = async <T,>(path: string, init?: RequestInit) => {
    if (init?.method) {
      writes.push({ path, body: JSON.parse(String(init.body)) as Record<string, unknown> })
      return { ...badge, version: 8 } as T
    }
    if (path.startsWith("/admin/skin-badge-groups?")) return slice([rank, theme]) as T
    if (path === "/regions") return [{ id: "vn", code: "VN", displayName: "Việt Nam", available: true }] as T
    throw new Error(`Unexpected request: ${path}`)
  }
  return { writes, request }
}
const show = (node: ReactNode) => render(node, { wrap: (screen) => <MemoryRouter>{screen}</MemoryRouter> })
const field = (label: string) =>
  [...document.querySelectorAll("label")]
    .find((node) => node.textContent?.trim().startsWith(label))!
    .querySelector("input")!

test("renaming a group keeps its names in the other languages", async () => {
  const { SkinBadgeGroupEditor } = await import("../src/features/media/components/badges/skin-badge-group-editor")
  const { writes, request } = saving()
  let closed = false
  await show(<SkinBadgeGroupEditor group={theme} locale="vi-VN" request={request} onClose={() => (closed = true)} />)

  await type(field("Tên nhóm"), "Sự kiện AIC")
  await click(button("Lưu nhóm nhãn"))
  await waitFor(() => closed)

  assert.deepEqual(writes, [
    {
      path: "/admin/skin-badge-groups/theme-aic",
      body: {
        expectedVersion: 5,
        kind: "THEME",
        translations: [{ locale: "vi-VN", displayName: "Sự kiện AIC" }, theme.translations[1]],
      },
    },
  ])
})

test("a new group is a theme with the name typed for it", async () => {
  const { SkinBadgeGroupEditor } = await import("../src/features/media/components/badges/skin-badge-group-editor")
  const { writes, request } = saving()
  let closed = false
  await show(<SkinBadgeGroupEditor group={null} locale="vi-VN" request={request} onClose={() => (closed = true)} />)

  await type(field("Mã nhóm"), "hoc-vien")
  await type(field("Tên nhóm"), "Học viện")
  await click(button("Lưu nhóm nhãn"))
  await waitFor(() => closed)

  assert.deepEqual(writes[0]?.body, {
    code: "hoc-vien",
    kind: "THEME",
    translations: [{ locale: "vi-VN", displayName: "Học viện" }],
  })
})

test("a new badge goes into the group chosen for it and gets its code from the server", async () => {
  const { SkinBadgeEditor } = await import("../src/features/media/components/badges/skin-badge-editor")
  const { writes, request } = saving()
  let closed = false
  await show(<SkinBadgeEditor badge={null} locale="vi-VN" request={request} onClose={() => (closed = true)} />)
  await waitFor(() => document.querySelector(`option[value="${theme.id}"]`))

  await type(field("Tên hiển thị"), "AIC 2026")
  await choose(document.querySelector<HTMLSelectElement>('select[aria-label="Nhóm nhãn"]')!, theme.id!)
  await click(button("Lưu nhãn trang phục"))
  await waitFor(() => closed)

  assert.deepEqual(writes[0]?.body, {
    regionCode: "vn",
    kind: "UNKNOWN",
    groupId: theme.id,
    translations: [{ locale: "vi-VN", displayName: "AIC 2026", iconAssetId: null }],
  })
})

test("the picker of a skin chooses a badge from a group opened in it", async () => {
  const { SkinBadgePicker } = await import("../src/features/media/components/badges/skin-badge-picker")
  const calls: string[] = []
  const request: Request = async <T,>(path: string) => {
    calls.push(path)
    if (path.startsWith("/admin/skin-badge-groups?")) return slice([theme]) as T
    return slice([{ ...badge, code: "aic", groupId: theme.id }]) as T
  }
  let chosen: string | null = null
  await show(<SkinBadgePicker value={null} onChange={(value) => (chosen = value)} locale="vi-VN" request={request} />)

  await click(document.querySelector('[aria-label="Chọn bậc trang phục"]'), "the picker")
  await click(await waitFor(() => document.querySelector('[aria-label="Mở nhóm nhãn Giải đấu AIC"]')))
  await click(await waitFor(() => button("A Hữu hạn")))

  assert.equal(chosen, "aic")
  assert.ok(calls.some((path) => new URL(path, "http://fixture").searchParams.get("groupId") === theme.id))
})

const localized = { ...badge, code: "limited", displayName: "Limited", actualLocale: "en-US", iconAssetId: "en-icon" }
const artwork: Request = async <T,>(path: string) => {
  assert.equal(path, "/admin/media/assets/en-icon", "Only the picture of this language is read")
  return {
    id: "en-icon",
    currentVersionId: "en-version",
    versions: [{ id: "en-version", url: "/icons/en-limited.webp" }],
    provenance: [],
  } as T
}

test("the picture of a badge opens large in place and gives the focus back when it closes", async () => {
  const { SkinBadgeArtwork } = await import("../src/features/media/components/badges/skin-badge-artwork")
  await show(<SkinBadgeArtwork badge={localized} locale="en-US" request={artwork} />)
  const trigger = await waitFor(() => button("Xem lớn Biểu tượng nhãn Limited · en-US"))

  await click(trigger)
  await waitFor(() => document.querySelector('[role="dialog"] img[src="/icons/en-limited.webp"]'))
  await click(document.querySelector('[role="dialog"] [data-slot="dialog-close"]'), "close button")

  await waitFor(() => !document.querySelector('[role="dialog"]') || null)
  // The dialog gives the focus back in a timeout after it is gone.
  await waitFor(() => document.activeElement === trigger)
})

test("a badge without a picture in this language says so and shows no other one", async () => {
  const { SkinBadgeArtwork } = await import("../src/features/media/components/badges/skin-badge-artwork")
  await show(<SkinBadgeArtwork badge={{ ...localized, iconAssetId: null }} locale="en-US" request={artwork} />)

  assert.ok(document.querySelector('[role="img"][aria-label="Chưa có ảnh cho nhãn Limited · en-US"]'))
  assert.equal(document.querySelector('button[aria-haspopup="dialog"]'), null)
})
