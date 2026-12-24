import { before, beforeEach } from "node:test"
import type { Build, BuildHero, CaptureDetail, CaptureImage, ReviewBuild } from "../../src/features/builds/builds-api"
import { catalogOverview } from "./catalog-overview"
import { answerMediaQueries, flush, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { fakeBackend, json, noContent, page, type ApiRequest, type Handler } from "./network"
import { sessionRoutes, signIn } from "./session"

const slots = (count: number) => Array.from({ length: count }, (_, at) => at + 1)

export const build = (id: string, position: number, extra: Partial<Build> = {}): Build => ({
  id,
  position,
  imageId: null,
  items: slots(6).map((slot) => ({ slot, itemId: `item-${slot}`, code: `item-${slot}` })),
  enchantmentSetId: "set",
  enchantments: slots(5).map((slot) => ({ slot, enchantmentId: `ench-${slot}`, code: `ench-${slot}` })),
  arcanaPageId: null,
  arcana: [],
  spellId: "flicker",
  spellCode: "flicker",
  contentKey: `key-${id}`,
  playerName: null,
  playerPower: null,
  playerWinRate: null,
  needsReview: false,
  note: null,
  reviewedAt: null,
  version: 3,
  ...extra,
})

export const hero = (code: string, name: string, builds: Build[], extra: Partial<BuildHero> = {}): BuildHero => ({
  heroId: code,
  heroCode: code,
  nameOnScreen: name,
  captureOrder: 1,
  result: "COLLECTED",
  builds,
  ...extra,
})

export const capture = (heroes: BuildHero[], extra: Partial<CaptureDetail> = {}): CaptureDetail => ({
  id: "capture",
  code: "vn-pro-20261212",
  regionCode: "VN",
  sourceKind: "PRO",
  sourceLabel: "Đề cử Pro",
  capturedAt: "2026-12-11T17:58:04Z",
  sourceTimeZone: "Asia/Ho_Chi_Minh",
  patchVariantId: null,
  patchCode: null,
  confirmedAt: null,
  heroCount: heroes.length,
  buildCount: heroes.flatMap((entry) => entry.builds).length,
  needsReviewCount: 0,
  version: 1,
  sourceRun: "run",
  sourceNote: null,
  createdAt: "2026-12-12T06:00:00Z",
  images: [],
  heroes,
  ...extra,
})

export const picture = (imageId: string, fileName = `${imageId.slice(0, 4)}.png`): CaptureImage => ({
  imageId,
  fileName,
  width: 2400,
  height: 1080,
  layout: "PREPARE",
})

const NAMES = {
  item: [
    "Đại địa ma nhãn",
    "Giày hộ vệ",
    "Áo choàng thần Ra",
    "Phù chú trường sinh",
    "Khiên thất truyền",
    "Nham thuẫn",
  ],
  spare: ["Diệt thần cung", "Giày du mục"],
}
const reference = (kind: string, id: string, name: string) => ({
  kind,
  id,
  code: id,
  iconAssetId: null,
  translations: [{ locale: "vi-VN", name, aliases: [], description: "" }],
})
const catalog = [
  ...NAMES.item.map((name, at) => reference("item", `item-${at + 1}`, name)),
  reference("item", "bow", NAMES.spare[0]!),
  reference("item", "boots", NAMES.spare[1]!),
  ...slots(5).map((slot) => reference("enchantment", `ench-${slot}`, `Phù hiệu ${slot}`)),
  reference("spell", "flicker", "Tốc biến"),
  reference("spell", "smite", "Trừng trị"),
]
const inShop = (id: string, categoryCode: string) => ({
  id,
  code: id,
  revision: { id: `${id}-1`, ownerId: id, rulesetId: "rules", revisionNo: 1, state: "PUBLISHED", version: 1 },
  missingFields: [],
  content: {
    iconAssetId: null,
    notes: null,
    translations: [],
    tier: 3,
    price: 2000,
    categoryCode,
    stats: [],
    components: [],
    shopPositions: [],
  },
})
const group = (code: string, name: string, displayOrder: number) => ({
  code,
  version: 1,
  displayOrder,
  translations: [{ locale: "vi-VN", name }],
})

export interface BuildsState {
  capabilities: string[]
  /** The newest first. */
  captures: CaptureDetail[]
  /** The pictures the private bucket holds, by SHA-256. */
  stored: Set<string>
  /** Code and name of the heroes the public Wiki lists. */
  wikiNames: [code: string, name: string][]
  /** Answers a request before the backend does. */
  refuse?: Handler
}

const fresh = (): BuildsState => ({
  capabilities: ["hero:write", "hero:publish", "catalog:read"],
  captures: [
    capture([
      hero("toro", "Toro", [build("t1", 1), build("t2", 2, { spellId: "smite", spellCode: "smite" })]),
      hero("krixi", "Krixi", [build("k1", 1)]),
      hero("violet", "Violet", [build("v1", 1)]),
    ]),
  ],
  stored: new Set(),
  wikiNames: [],
})

const keyOf = ({ items, enchantments, arcana, spellId }: ReviewBuild) =>
  JSON.stringify([items.map((item) => item.itemId), enchantments.map((entry) => entry.enchantmentId), arcana, spellId])

function summaryOf({ heroes, images: _, sourceRun: _run, sourceNote: _note, createdAt: _at, ...rest }: CaptureDetail) {
  const builds = heroes.flatMap((entry) => entry.builds)
  return {
    ...rest,
    heroCount: heroes.length,
    buildCount: builds.length,
    needsReviewCount: builds.filter((entry) => entry.needsReview).length,
  }
}

/** The recommended builds page over a backend that keeps what is saved, fresh for every test. */
export function buildsPageTests() {
  let state = fresh()

  const answer = ({ method, pathname, body }: ApiRequest) => {
    if (pathname === "/admin/build-captures") return page(state.captures.map(summaryOf))
    if (pathname === "/admin/rulesets") return json([{ id: "rules", code: "Shared gameplay", description: null }])
    if (pathname === "/admin/publication-overview") return json(catalogOverview)
    if (pathname === "/admin/reference-catalog") return page(catalog)
    if (pathname === "/admin/reference-settings") return json({ version: 1, settings: { entities: [] } })
    if (pathname === "/admin/item-categories")
      return json([group("attack", "Công", 0), group("toc-chay", "Tốc chạy", 1)])
    if (pathname === "/admin/items")
      return page([
        ...NAMES.item.map((_, at) => inShop(`item-${at + 1}`, at === 1 ? "toc-chay" : "attack")),
        inShop("bow", "attack"),
        inShop("boots", "toc-chay"),
      ])
    if (pathname === "/admin/enchantment-branches") return json([])
    if (/^\/admin\/(enchantments|arcana|spells)$/.test(pathname)) return page([])
    if (pathname === "/hero-kits") return json({ region: "VN", heroes: [] })
    if (pathname === "/heroes") {
      const items = state.wikiNames.map(([code, name]) => ({ id: code, code, name }))
      return json({ page: { items, page: 0, size: 100, totalElements: items.length } })
    }
    if (pathname === "/admin/source-files/links") {
      const asked = (body as { sha256: string[] }).sha256
      const link = (sha256: string) => ({
        sha256,
        url: `https://bucket.test/${sha256}`,
        expiresAt: "2099-01-01T00:00:00Z",
      })
      return json({
        items: asked.filter((sha256) => state.stored.has(sha256)).map(link),
        missing: asked.filter((sha256) => !state.stored.has(sha256)),
      })
    }
    if (pathname === "/admin/source-collections") {
      if (method === "GET") return page([])
      return json({ id: "spare", ...(body as object) }, 201)
    }
    if (pathname === "/admin/source-collections/spare/uploads") {
      state.stored.add((body as { sha256: string }).sha256)
      return json({ status: "STORED", file: { id: "file" } })
    }

    const [, , , captureId, part, buildId, image] = pathname.split("/")
    const at = state.captures.findIndex((entry) => entry.id === captureId)
    const found = state.captures[at]
    if (!found) return undefined
    if (method === "DELETE") {
      state.captures.splice(at, 1)
      return noContent()
    }
    if (part === "confirm") {
      found.confirmedAt = "2026-12-22T00:00:00Z"
      found.version += 1
      return json(summaryOf(found))
    }
    if (part !== "builds") return json({ ...found, ...summaryOf(found) })
    const target = found.heroes.flatMap((entry) => entry.builds).find((entry) => entry.id === buildId)!
    const sent = body as ReviewBuild & { image: CaptureImage | null }
    if (sent.expectedVersion !== target.version) return json({ code: "CONFLICT", detail: "Bộ này vừa được đổi." }, 409)
    target.version += 1
    if (image) {
      target.imageId = sent.image?.imageId ?? null
      if (sent.image) found.images.push(sent.image)
      return json({ build: { ...target }, capture: summaryOf(found) })
    }
    const coded = <T extends object>(entries: T[], id: keyof T) =>
      entries.map((entry) => ({ ...entry, code: entry[id] as string }))
    Object.assign(target, {
      items: coded(sent.items, "itemId"),
      enchantments: coded(sent.enchantments, "enchantmentId"),
      arcana: coded(sent.arcana, "arcanaId"),
      spellId: sent.spellId,
      spellCode: sent.spellId,
      needsReview: sent.needsReview,
      note: sent.note,
      contentKey: keyOf(sent),
    })
    if (sent.needsReview) found.confirmedAt = null
    return json({ build: { ...target }, capture: summaryOf(found) })
  }

  const backend = fakeBackend(
    (request) => sessionRoutes({ capabilities: state.capabilities })(request),
    (request) => state.refuse?.(request),
    answer,
  )
  const dom = withDom({
    url: "http://localhost/builds",
    globals: ({ window }) => {
      window.HTMLElement.prototype.scrollIntoView = () => {}
      window.HTMLElement.prototype.scrollTo = () => {}
      window.HTMLElement.prototype.hasPointerCapture = () => false
      return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
    },
  })
  before(signIn)
  beforeEach(() => {
    state = fresh()
    backend.requests.length = 0
  })

  return {
    /** What the backend holds, to set up before the page opens and to read after. */
    get state() {
      return state
    },
    /** A build as the backend holds it now. */
    build: (id: string) =>
      state.captures
        .flatMap((entry) => entry.heroes)
        .flatMap((entry) => entry.builds)
        .find((entry) => entry.id === id)!,
    /** What the page wrote, in order. Asking for links is reading. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && !/^\/auth\/|\/links$/.test(pathname))
        .map(({ method, pathname }) => `${method} ${pathname}`),
    /** Opens the page and waits for its heroes; what it returns reads the address. */
    async open(address = "/builds", { phone = false, readOnly = false } = {}) {
      answerMediaQueries(dom.window, (query) => (/max-width/.test(query) ? phone : !phone))
      dom.window.HTMLElement.prototype.getBoundingClientRect = () => new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0)
      if (readOnly) state.capabilities = ["catalog:read"]
      const { verifySession } = await import("../../src/app/auth/session")
      await verifySession()
      const { createMemoryRouter, RouterProvider } = await import("react-router")
      const { BuildsPage } = await import("../../src/features/builds/builds-page")
      const { Toaster } = await import("@aov/ui/components/sonner")
      const router = createMemoryRouter([{ path: "/builds", element: <BuildsPage /> }], { initialEntries: [address] })
      await render(
        <>
          <RouterProvider router={router} />
          <Toaster />
        </>,
      )
      await waitFor(() => document.querySelector("[data-entry]"), "The heroes are listed")
      await flush()
      return { param: (key: string) => new URLSearchParams(router.state.location.search).get(key) }
    },
  }
}
