import { before, beforeEach } from "node:test"
import type {
  ArcanaContent,
  EnchantmentContent,
  ItemContent,
  SpellContent,
  WarehouseContents,
  WarehouseKind,
} from "@aov/ui/lib/warehouse-content"
import type { CatalogChange } from "../../src/features/warehouse/components/history/catalog-changes"
import type { WarehouseEntry, WarehouseRevision } from "../../src/features/warehouse/model/warehouse-types"
import { answerMediaQueries, flush, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { fakeBackend, json, page, type ApiRequest, type Handler } from "./network"
import { sessionRoutes, signIn } from "./session"

const patch = (id: string, patchCode: string, rulesetOrdinal: number, testOpenedOn: string | null = null) => ({
  id,
  patchId: `patch-${id}`,
  seasonId: "season",
  patchCode,
  patchTitle: null,
  rulesetId: "rules",
  rulesetOrdinal,
  status: "PUBLISHED",
  testOpenedOn,
})
/** The patch after the one in play, open on the test server. */
export const TEST_BUILD = patch("test", "2027-01-07", 3, "2026-12-03")
const overview = {
  asOf: "2026-12-22T00:00:00Z",
  rulesets: [{ id: "rules", code: "Shared gameplay", description: null }],
  assignments: [],
  markets: [{ id: "vn", code: "VN", displayName: "Việt Nam", available: true, currentReleaseId: "release" }],
  seasonSchedules: [],
  seasons: [{ id: "season", regionId: "vn", code: "s4", displayName: "S4 2026", ordinal: 4 }],
  releases: [
    {
      id: "release",
      variantId: "new",
      regionId: "vn",
      seasonId: "season",
      effectiveOn: "2026-12-10",
      phase: "CURRENT",
    },
  ],
}

export function revision(ownerId: string, change: Partial<WarehouseRevision> = {}): WarehouseRevision {
  return {
    id: `${ownerId}-1`,
    ownerId,
    code: ownerId,
    rulesetId: "rules",
    revisionNo: 1,
    state: "PUBLISHED",
    version: 1,
    publicationSequence: 1,
    publishedAt: "2026-11-26T00:00:00Z",
    cause: "DATA_BASELINE",
    effectiveFromPatchVariantId: "old",
    sourceRevisionId: null,
    createdAt: "2026-11-26T00:00:00Z",
    updatedAt: "2026-11-26T00:00:00Z",
    ...change,
  }
}

type Entry<K extends WarehouseKind = WarehouseKind> = WarehouseEntry<WarehouseContents[K]>
export const entry = <C extends WarehouseContents[WarehouseKind]>(
  id: string,
  content: C,
  change: Partial<WarehouseRevision> = {},
  missingFields: string[] = [],
): WarehouseEntry<C> => ({ id, code: id, revision: revision(id, change), content, missingFields })

const named = (name: string, description: string | null = null) => ({
  iconAssetId: null,
  notes: null,
  translations: [{ locale: "vi-VN", name, summary: null, description }],
})
export const item = (name: string, change: Partial<ItemContent> = {}): ItemContent => ({
  ...named(name),
  tier: 1,
  price: 250,
  categoryCode: "cong",
  shopPositions: [],
  recipeStatus: "NONE",
  components: [],
  stats: [],
  ...change,
})
export const enchantment = (name: string, change: Partial<EnchantmentContent> = {}): EnchantmentContent => ({
  ...named(name),
  branchCode: "light",
  tier: 1,
  position: 0,
  activation: "PASSIVE",
  cooldownSeconds: null,
  cooldownMaxSeconds: null,
  maxUses: null,
  availableFromSeconds: null,
  availableUntilSeconds: null,
  ...change,
})
export const arcana = (name: string, change: Partial<ArcanaContent> = {}): ArcanaContent => ({
  ...named(name),
  color: "RED",
  tier: 3,
  stats: [],
  ...change,
})
export const spell = (name: string, change: Partial<SpellContent> = {}): SpellContent => ({
  ...named(name),
  cooldownSeconds: 90,
  unlockLevel: null,
  availability: "AVAILABLE",
  legacy: false,
  displayOrder: 0,
  states: [],
  ...change,
})

const attack = (value: number) => [{ key: "physical-attack", value, unit: null }]
const metadata = (code: string, name: string, displayOrder: number) => ({
  code,
  version: 1,
  displayOrder,
  iconAssetId: null,
  backgroundAssetId: null,
  color: null,
  translations: [{ locale: "vi-VN", name }],
})

export interface ArmoryState {
  capabilities: string[]
  patches: (typeof TEST_BUILD)[]
  /** Every version of every entry, the newest last. */
  entries: Record<WarehouseKind, Entry[]>
  changes: Partial<CatalogChange>[]
  /** Answers a write before the backend does. */
  refuse?: Handler
}

const fresh = (): ArmoryState => ({
  patches: [patch("new", "2026-12-10", 2), patch("old", "2026-11-26", 1)],
  capabilities: ["item", "enchantment", "arcana", "spell"].flatMap((kind) => [`${kind}:write`, `${kind}:publish`]),
  entries: {
    items: [
      entry("sword", item("Kiếm dài", { stats: attack(20) })),
      entry("bow", item("Cung lớn", { tier: 3, price: 2000 })),
      entry("shield", item("Khiên gỗ", { categoryCode: "thu" })),
      entry("shield", item("Khiên gỗ", { categoryCode: "thu", price: 300 }), {
        id: "shield-2",
        revisionNo: 2,
        state: "DRAFT",
        cause: "CONTENT_CORRECTION",
        sourceRevisionId: "shield-1",
      }),
    ],
    enchantments: [
      entry("contrast", enchantment("Tương phản")),
      entry("orb", enchantment("Thánh châu", { position: 2 })),
    ],
    arcana: [
      entry("red-attack", arcana("Đỏ III Công vật lý", { stats: attack(3.2) })),
      entry("red-old", arcana("Đỏ I Công vật lý", { tier: 1, stats: attack(1) })),
    ],
    spells: [
      entry("sprint", spell("Tốc hành")),
      entry("smite", spell("Trừng trị", { displayOrder: 1, availability: "REMOVED", legacy: true })),
    ],
  },
  changes: [],
})

/** The armory pages over a backend that keeps what is saved, fresh for every test. */
export function armoryPageTests() {
  let state = fresh()
  let wide = true

  /** Each entry at its newest version by the order of the patches, up to one patch or among the drafts when asked. */
  const catalogOf = (all: Entry[], asked: URLSearchParams) => {
    const at = (id?: string | null) => state.patches.find((variant) => variant.id === id)?.rulesetOrdinal ?? 0
    const until = asked.get("patchVariantId")
    const held = ({ revision }: Entry) => {
      if (asked.get("draftsOnly")) return revision.state === "DRAFT"
      if (until) return revision.state === "PUBLISHED" && at(revision.effectiveFromPatchVariantId) <= at(until)
      return revision.state !== "DISCARDED"
    }
    const sorted = all
      .filter(held)
      .sort((a, b) => at(a.revision.effectiveFromPatchVariantId) - at(b.revision.effectiveFromPatchVariantId))
    return [...new Map(sorted.map((version) => [version.id, version])).values()]
  }

  const answer = ({ method, pathname, url, body }: ApiRequest) => {
    const [, , area, id, part, revisionId, verb] = pathname.split("/")
    const sent = body as Record<string, never>
    if (pathname === "/admin/publication-overview") return json({ ...overview, variants: state.patches })
    if (pathname === "/admin/rulesets") return json(overview.rulesets)
    if (pathname === "/admin/item-categories") return json([metadata("cong", "Công", 0), metadata("thu", "Thủ", 1)])
    if (pathname === "/admin/enchantment-branches")
      return json([metadata("light", "Tháp quang minh", 0), metadata("dark", "Vực hỗn mang", 1)])
    if (pathname === "/admin/catalog-changes")
      return json(state.changes.filter((change) => change.domain === url.searchParams.get("domain")))
    if (pathname === "/admin/reference-catalog" || pathname === "/admin/videos") return page([])
    if (pathname === "/admin/videos/subjects") return json({ items: [] })
    if (!(area in state.entries)) return undefined

    const kind = area as WarehouseKind
    const all = state.entries[kind]
    const versions = all.filter((version) => version.id === id && version.revision.state !== "DISCARDED")
    if (!id && method === "GET") return page(catalogOf(all, url.searchParams))
    if (!id) {
      const code = sent.code as string
      const made = entry(
        code,
        sent.content as ItemContent,
        { state: "DRAFT", publishedAt: null, effectiveFromPatchVariantId: null },
        ["effectiveFromPatchVariantId", "iconAssetId"],
      )
      all.push(made)
      return json(made, 201)
    }
    if (part === "changes" || part === "removals") return json([])
    if (part === "slugs") return json({ slugs: [] })
    if (part === "revisions" && !revisionId) return json(versions.map((version) => version.revision).reverse())
    const at = all.findIndex((version) => version.revision.id === revisionId)
    if (part === "revisions") return json(all[at])
    if (part !== "drafts") return undefined
    if (!revisionId) {
      const source = versions.find((version) => version.revision.id === sent.sourceRevisionId)!
      const revisionNo = source.revision.revisionNo + 1
      const draft = {
        ...source,
        revision: {
          ...source.revision,
          id: `${id}-${revisionNo}`,
          revisionNo,
          version: 1,
          state: "DRAFT",
          cause: sent.cause,
          sourceRevisionId: sent.sourceRevisionId,
          effectiveFromPatchVariantId: sent.effectiveFromPatchVariantId ?? source.revision.effectiveFromPatchVariantId,
        } as WarehouseRevision,
      }
      all.push(draft)
      return json(draft, 201)
    }
    const now = all[at]!
    all[at] = {
      ...now,
      ...(method === "PUT" && { content: sent.content }),
      revision: {
        ...now.revision,
        version: now.revision.version + 1,
        ...(verb === "publish" && { state: "PUBLISHED" }),
        ...(verb === "discard" && { state: "DISCARDED" }),
        ...(!!sent.effectiveFromPatchVariantId && {
          effectiveFromPatchVariantId: sent.effectiveFromPatchVariantId as string,
        }),
      },
    }
    return json(all[at])
  }

  const backend = fakeBackend(
    (request) => sessionRoutes({ capabilities: state.capabilities })(request),
    (request) => (request.method === "GET" ? undefined : state.refuse?.(request)),
    answer,
  )
  const dom = withDom({
    url: "http://localhost/items",
    globals: ({ window }) => {
      window.HTMLElement.prototype.scrollIntoView = () => {}
      window.HTMLElement.prototype.scrollTo = () => {}
      return { fetch: backend.fetch, FormData: window.FormData, ResizeObserver: QuietResizeObserver }
    },
  })
  before(signIn)
  beforeEach(() => {
    state = fresh()
    wide = true
    backend.requests.length = 0
    dom.window.sessionStorage.clear()
  })

  return {
    /** What the backend holds, to set up before the page opens and to read after. */
    get state() {
      return state
    },
    /** What the page wrote, in order: the method and the path, and the body on its own. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && !pathname.startsWith("/auth/"))
        .map(({ method, pathname, body }) => ({ to: `${method} ${pathname}`, body: body as Record<string, unknown> })),
    /** Opens a page and waits for its list; what it returns reads the address. */
    async open(address = "/items", { phone = false, readOnly = false } = {}) {
      wide = !phone
      answerMediaQueries(dom.window, (query) => (/max-width/.test(query) ? !wide : wide))
      dom.window.HTMLElement.prototype.getBoundingClientRect = () => new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0)
      if (readOnly) state.capabilities = ["catalog:read"]
      const { verifySession } = await import("../../src/app/auth/session")
      await verifySession()
      const { createMemoryRouter, RouterProvider } = await import("react-router")
      const { ArmoryPage } = await import("../../src/features/warehouse/pages/armory-page")
      const router = createMemoryRouter(
        (["items", "enchantments", "arcana", "spells"] as const).map((kind) => ({
          path: `/${kind}`,
          element: <ArmoryPage kind={kind} />,
        })),
        { initialEntries: [address] },
      )
      await render(<RouterProvider router={router} />)
      await waitFor(() => document.querySelector("[data-entry]"), "The entries are listed")
      await flush()
      return {
        param: (key: string) => new URLSearchParams(router.state.location.search).get(key),
        go: (to: string) => router.navigate(to),
      }
    },
  }
}
