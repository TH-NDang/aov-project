import { before, beforeEach } from "node:test"
import type { RecordedChangeSet } from "../../src/features/publishing/components/patch-changes/patch-change-lines"
import type { CatalogChange } from "../../src/features/warehouse/components/history/catalog-changes"
import { answerMediaQueries, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { fakeBackend, json, noContent, page, type ApiRequest, type Handler } from "./network"
import { sessionRoutes, signIn } from "./session"

const variant = (id: string, patchCode: string, rulesetOrdinal: number, patchTitle: string | null = null) => ({
  id,
  patchId: `patch-${id}`,
  seasonId: "season",
  patchCode,
  patchTitle,
  rulesetId: "rules",
  rulesetOrdinal,
  status: "PUBLISHED",
  dataReviewState: "PENDING",
  dataReviewVersion: 0,
  testOpenedOn: null,
})

const overview = {
  asOf: "2026-12-22T00:00:00Z",
  rulesets: [{ id: "rules", code: "Shared gameplay", description: null }],
  assignments: [],
  markets: [
    {
      id: "vn",
      code: "VN",
      displayName: "Việt Nam",
      available: true,
      currentRulesetId: "rules",
      currentSeasonId: "season",
      currentReleaseId: "release",
    },
    { id: "th", code: "TH", displayName: "Thái Lan", available: false },
  ],
  seasonSchedules: [],
  seasons: [{ id: "season", regionId: "vn", code: "s4", displayName: "S4 2026", ordinal: 4 }],
  variants: [variant("new", "2026-12-10", 2, "Giữa mùa"), variant("old", "2026-11-26", 1)],
  releases: [
    {
      id: "release",
      variantId: "new",
      regionId: "vn",
      seasonId: "season",
      effectiveOn: "2026-12-10",
      sourceUrl: null,
      status: "SCHEDULED",
      phase: "CURRENT",
    },
  ],
}

/** The patch after the one in play, open on the test server. */
export const TEST_BUILD = { ...variant("test", "2027-01-07", 3), testOpenedOn: "2026-12-03" }

/** A hero of the patch whose health went from 3000 to 3200. */
export const recorded = (heroId: string, change: Partial<RecordedChangeSet> = {}): RecordedChangeSet => ({
  id: `change-${heroId}`,
  heroId,
  heroCode: heroId,
  patchVariantId: "new",
  sourceKind: "PATCH_NOTES",
  overallKind: "BUFF",
  assessmentVersion: 1,
  introducesHero: false,
  summary: "Tăng máu",
  actualLocale: "vi-VN",
  fromHeroRevisionId: null,
  toHeroRevisionId: null,
  reason: null,
  changes: [
    {
      id: `${heroId}-hp`,
      type: "HERO_STAT_CHANGE",
      changeKind: "BUFF",
      statKey: "HP",
      unitCode: "FLAT",
      oldValue: 3000,
      newValue: 3200,
    },
  ],
  ...change,
})

const HEROES = { airi: "Airi", lorion: "Lorion", violet: "Violet", zuka: "Zuka" }
const skill = (skillKey: string, kind: string, displayOrder: number, name: string) => ({
  skillKey,
  kind,
  formKey: null,
  displayOrder,
  iconAssetId: null,
  translations: [{ locale: "vi-VN", name, description: "" }],
  effects: [],
})
const content = {
  skills: { skills: [skill("skill-0-1", "PASSIVE", 0, "Sắc lẻm"), skill("skill-1-1", "ACTIVE", 1, "Phi tiêu")] },
}

export interface PatchState {
  capabilities: string[]
  changes: RecordedChangeSet[]
  sources: unknown[]
  items: CatalogChange[]
  /** Patches beside the one in play and the one before it. */
  patches: (typeof TEST_BUILD)[]
  /** The items of the shop as Admin lists them, the newest version of each. */
  shop: unknown[]
  /** The heroes a visitor of the Wiki gets. */
  heroes: { id: string; name: string; revisionId: string }[]
  /** The items a visitor of the Wiki gets, and Admin for the patch in play. */
  played: unknown[]
  notes: string
  /** Answers a write before the backend does. */
  refuse?: Handler
}

const fresh = (): PatchState => ({
  capabilities: ["catalog:read", "patch:write", "item:publish"],
  changes: [recorded("airi"), recorded("violet", { overallKind: "NERF", summary: "Giảm máu" })],
  sources: [{ url: "https://lienquan.garena.vn/patch", label: "Ghi chú", locale: "vi-VN", region: "VN" }],
  items: [],
  patches: [],
  heroes: [{ id: "airi", name: "Airi", revisionId: "airi-revision" }],
  shop: [item("sword", "Kiếm dài"), item("shield", "Khiên lớn")],
  played: [item("sword", "Kiếm dài"), item("shield", "Khiên lớn")],
  notes: "",
})

export const itemChange = (change: Partial<CatalogChange> = {}): CatalogChange => ({
  id: "item-change",
  domain: "ITEM",
  ownerId: "sword",
  code: "sword",
  name: "Kiếm dài",
  iconAssetId: null,
  rulesetId: "rules",
  patchVariantId: "new",
  fromRevisionId: null,
  toRevisionId: "sword-revision",
  kinds: ["BUFF"],
  summary: "Tăng công",
  actualLocale: "vi-VN",
  sourceUrl: null,
  confirmed: true,
  recordedAt: "2026-12-10T00:00:00Z",
  ...change,
})

export const item = (id: string, name: string, content: object = {}, patchVariantId: string | null = null) => ({
  id,
  code: id,
  revision: {
    id: `${id}-${patchVariantId ?? "revision"}`,
    state: "PUBLISHED",
    effectiveFromPatchVariantId: patchVariantId,
  },
  content: {
    iconAssetId: null,
    price: 250,
    components: [],
    stats: [],
    translations: [{ locale: "vi-VN", name, description: "" }],
    ...content,
  },
})

/** The Patch page over a backend that keeps what is saved, fresh for every test. */
export function patchPageTests() {
  let state = fresh()
  let wide = true
  const answer = ({ method, pathname, url, body }: ApiRequest) => {
    const [, , area, id, part, key] = pathname.split("/")
    const sent = body as Record<string, never>
    if (pathname === "/admin/publication-overview")
      return json({ ...overview, variants: [...state.patches, ...overview.variants] })
    if (pathname === "/admin/reference-catalog")
      return page(
        Object.entries(HEROES).map(([heroId, name]) => ({
          id: heroId,
          heroId,
          kind: "hero",
          code: heroId,
          iconAssetId: null,
          translations: [{ locale: "vi-VN", name, aliases: [], description: "" }],
        })),
      )
    if (area === "patch-variants" && part === "sources") return json(state.sources)
    if (area === "patch-variants" && part === "notes") return json({ body: state.notes, version: 0 })
    if (area === "patch-variants" && part === "hero-changes") {
      if (method === "GET") return json(id === "new" ? state.changes : [])
      if (key === "order") return noContent()
      const heroId = sent.heroId as string
      state.changes = [
        recorded(heroId, { overallKind: null, assessmentVersion: 0, summary: "Mới", introducesHero: false }),
        ...state.changes,
      ]
      return json({ id: `change-${heroId}` }, 201)
    }
    if (area === "hero-changes") {
      const put = (change: Partial<RecordedChangeSet>) => {
        state.changes = state.changes.map((row) => (row.id === id ? { ...row, ...change } : row))
        return part === "assessment" ? json({}) : noContent()
      }
      if (part === "assessment") return put({ overallKind: sent.kind, assessmentVersion: 2 })
      if (part === "reasons") return put({ reason: { text: sent.reason, locale: "vi-VN", version: 1 } })
      return put({ summary: (sent.summaryTranslations as { summary: string }[])[0]!.summary })
    }
    if (area === "heroes" && part === "revisions" && !key)
      return json([{ id: `${id}-revision`, heroId: id, rulesetId: "rules", revisionNo: 1, state: "PUBLISHED" }])
    if (area === "heroes" && part === "revisions")
      return json({ revision: { id: key, heroId: id, rulesetId: "rules", sections: {} }, content })
    if (area === "heroes" && part === "forms") return json({ holder: null, forms: [], version: 0 })
    if (area === "heroes" && part === "skill-images") return page([])
    if (pathname === "/admin/catalog-changes") return json(url.searchParams.get("domain") === "ITEM" ? state.items : [])
    if (pathname === "/admin/items") {
      if (url.searchParams.get("draftsOnly")) return page([])
      return page(url.searchParams.get("patchVariantId") === "new" ? state.played : state.shop)
    }
    if (pathname === "/items") return page(state.played)
    if (["/enchantments", "/arcana", "/spells"].includes(pathname.replace("/admin", ""))) return page([])
    if (pathname === "/heroes")
      return json({ page: { items: state.heroes, page: 0, size: 100, totalElements: state.heroes.length } })
    if (pathname === "/admin/heroes")
      return page([{ id: "oswin", revisions: [{ id: "oswin-test", effectiveFromPatchVariantId: "test" }] }])
    if (pathname === "/admin/item-categories") return json([])
    if (pathname === "/admin/items/shield/revisions")
      return json([
        {
          id: "shield-revision",
          rulesetId: "rules",
          state: "PUBLISHED",
          cause: "DATA_BASELINE",
          revisionNo: 1,
          effectiveFromPatchVariantId: "new",
        },
        {
          id: "shield-test-revision",
          rulesetId: "rules",
          state: "PUBLISHED",
          cause: "GAME_PATCH",
          revisionNo: 2,
          effectiveFromPatchVariantId: "test",
        },
      ])
    if (pathname === "/admin/items/shield/changes" && method === "POST") return json({ id: "recorded" }, 201)
    return undefined
  }
  const backend = fakeBackend(
    (request) => sessionRoutes({ capabilities: state.capabilities })(request),
    (request) => (request.method === "GET" ? undefined : state.refuse?.(request)),
    answer,
  )
  const dom = withDom({
    url: "http://localhost/game-configuration",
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
    dom.window.localStorage.clear()
    backend.requests.length = 0
  })

  return {
    /** What the backend holds, to set up before the page opens and to read after. */
    get state() {
      return state
    },
    /** What the page wrote, in order. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && !pathname.startsWith("/auth/"))
        .map(({ method, pathname, body }) => ({ method, pathname, body })),
    async open(address = "/game-configuration", { phone = false, readOnly = false } = {}) {
      wide = !phone
      answerMediaQueries(dom.window, (query) => (/max-width/.test(query) ? !wide : wide))
      if (readOnly) state.capabilities = ["catalog:read"]
      const { verifySession } = await import("../../src/app/auth/session")
      await verifySession()
      const { MemoryRouter } = await import("react-router")
      const { PatchPage } = await import("../../src/features/patch/patch-page")
      await render(
        <MemoryRouter initialEntries={[address]}>
          <PatchPage />
        </MemoryRouter>,
      )
      await waitFor(() => document.querySelector('[aria-label="Nội dung patch"]'), "The patch opens")
    },
  }
}
