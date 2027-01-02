import { before, beforeEach } from "node:test"
import type { ItemNote, MadeBuild, MachinePick } from "@aov/ui/lib/machine-build"
import type { BuildReview, MachineBuild, MachineRun } from "../../src/features/machine-builds/machine-builds-api"
import { catalogOverview } from "./catalog-overview"
import { answerMediaQueries, flush, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { fakeBackend, json, noContent, page, type ApiRequest } from "./network"
import { sessionRoutes, signIn } from "./session"

const ITEMS: Record<string, string> = {
  boots: "Giày hộ vệ",
  bow: "Diệt thần cung",
  spear: "Thương khung kiếm",
  blade: "Hercule",
  cloak: "Áo choàng thần Ra",
  shield: "Khiên thất truyền",
  staff: "Trượng băng",
  walkers: "Giày du mục",
}
const HEROES: Record<string, string> = { aya: "Aya", erin: "Erin", yorn: "Yorn" }
/** The six items every build of the fixture starts from. */
export const SIX = ["boots", "bow", "spear", "blade", "cloak", "shield"]

export const pick = (itemId: string, extra: Partial<MachinePick> = {}): MachinePick => ({
  itemId,
  fresh: false,
  ownCount: 9,
  ownTotal: 10,
  like: [],
  damage: 12,
  toughness: 0,
  sources: [],
  next: [],
  rankBefore: null,
  rankAfter: null,
  ...extra,
})

export const made = (extra: Partial<MadeBuild> = {}): MadeBuild => ({
  kit: { basicShare: 70, ranged: true, healthScales: false },
  ownBuilds: 10,
  like: [],
  previous: SIX,
  picks: SIX.map((id) => pick(id)),
  tries: [],
  swaps: [],
  ...extra,
})

export const machineBuild = (id: string, heroId: string, extra: Partial<MachineBuild> = {}): MachineBuild => ({
  id,
  heroId,
  heroCode: heroId,
  damageKind: "PHYSICAL",
  place: "LANE",
  status: "WAITING",
  items: SIX,
  made: made(),
  note: null,
  reviewedAt: null,
  version: 1,
  ...extra,
})

interface StoredRun {
  run: Omit<MachineRun, "waiting" | "approved" | "rejected">
  items: ItemNote[]
  builds: MachineBuild[]
}

export const storedRun = (id: string, builds: MachineBuild[], patchCode = "2027-s1"): StoredRun => ({
  run: {
    id,
    code: id,
    patchVariantId: `${patchCode}-variant`,
    patchCode,
    method: "habit-and-numbers-1",
    madeAt: "2027-01-02T03:00:00Z",
    note: null,
    version: 4,
  },
  items: [
    {
      itemId: "bow",
      fresh: false,
      part: null,
      suits: "BASIC_ATTACKS",
      guards: null,
      use: { "vi-VN": "Bỏ qua một phần giáp của địch." },
    },
  ],
  builds,
})

const fresh = () => ({
  capabilities: ["hero:write", "hero:publish", "catalog:read"],
  runs: [storedRun("s1", [machineBuild("e", "erin"), machineBuild("a", "aya"), machineBuild("y", "yorn")])],
})

const runOf = ({ run, builds }: StoredRun): MachineRun => {
  const count = (status: MachineBuild["status"]) => builds.filter((entry) => entry.status === status).length
  return { ...run, waiting: count("WAITING"), approved: count("APPROVED"), rejected: count("REJECTED") }
}

/** The text of every item, as the Wiki keeps it: what it gives, then what it does. */
const ITEM_TEXT = "+1100 Máu tối đa\n+150 Giáp\n\nNội tại duy nhất – Chúc phúc: Hồi máu khi đánh lính."

const named = (kind: string, names: Record<string, string>) =>
  Object.entries(names).map(([id, name]) => ({
    kind,
    id,
    code: id,
    iconAssetId: null,
    translations: [{ locale: "vi-VN", name, aliases: [], description: kind === "item" ? ITEM_TEXT : "" }],
  }))

const heroPage = {
  items: Object.entries(HEROES).map(([code, name]) => ({ id: code, code, name })),
  page: 0,
  size: 100,
  totalElements: Object.keys(HEROES).length,
}

/** The page of machine builds over a backend that keeps what is saved, fresh for every test. */
export function machineBuildsPageTests() {
  let state = fresh()

  const answerRuns = ({ method, pathname, body }: ApiRequest) => {
    const [, , , runId, part, buildId] = pathname.split("/")
    if (!runId && method === "GET") return page(state.runs.map(runOf))
    if (!runId) {
      const { code } = body as { code: string }
      const added = storedRun(code, [machineBuild("new", "aya")])
      state.runs.unshift(added)
      return json({ run: runOf(added), items: added.items, builds: added.builds }, 201)
    }
    const found = state.runs.find((entry) => entry.run.id === runId)!
    if (method === "DELETE") {
      state.runs = state.runs.filter((entry) => entry !== found)
      return noContent()
    }
    if (!part) return json({ run: runOf(found), items: found.items, builds: found.builds })

    const asked =
      part === "approvals"
        ? (body as { builds: { buildId: string; expectedVersion: number }[] }).builds
        : [{ buildId: buildId!, expectedVersion: (body as { expectedVersion: number }).expectedVersion }]
    const targets = asked.map((entry) => found.builds.find((build) => build.id === entry.buildId)!)
    if (targets.some((target, at) => target.version !== asked[at]!.expectedVersion))
      return json({ code: "BUILD_VERSION_CONFLICT", detail: "Changed meanwhile." }, 409)
    const { status, items, note } = body as BuildReview
    for (const target of targets)
      Object.assign(target, part === "approvals" ? { status: "APPROVED" } : { status, items, note }, {
        version: target.version + 1,
      })
    found.run.version += 1
    return json({ run: runOf(found), builds: targets.map((target) => ({ ...target })) })
  }

  const answer = (request: ApiRequest) => {
    const { pathname } = request
    if (pathname.startsWith("/admin/machine-build-runs")) return answerRuns(request)
    if (pathname === "/admin/rulesets") return json([{ id: "rules", code: "Shared gameplay", description: null }])
    if (pathname === "/admin/publication-overview") return json(catalogOverview)
    if (pathname === "/admin/reference-catalog") return page(named("item", ITEMS))
    if (pathname === "/admin/reference-settings") return json({ version: 1, settings: { entities: [] } })
    if (/^\/admin\/(item-categories|enchantment-branches)$/.test(pathname)) return json([])
    if (/^\/admin\/(items|enchantments|arcana|spells)$/.test(pathname)) return page([])
    if (pathname === "/heroes") return json({ page: heroPage })
    return undefined
  }
  const backend = fakeBackend((request) => sessionRoutes({ capabilities: state.capabilities })(request), answer)
  const dom = withDom({
    url: "http://localhost/machine-builds",
    globals: ({ window }) => {
      window.HTMLElement.prototype.scrollIntoView = () => {}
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
    build: (id: string) => state.runs.flatMap((entry) => entry.builds).find((entry) => entry.id === id)!,
    /** What the page wrote, in order. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && !/^\/auth\//.test(pathname))
        .map(({ method, pathname }) => `${method} ${pathname}`),
    /** Opens the page and waits for its builds; what it returns reads the address. */
    async open(address = "/machine-builds", { phone = false, readOnly = false } = {}) {
      answerMediaQueries(dom.window, (query) => (/max-width/.test(query) ? phone : !phone))
      dom.window.HTMLElement.prototype.getBoundingClientRect = () => new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0)
      if (readOnly) state.capabilities = ["catalog:read"]
      const { verifySession } = await import("../../src/app/auth/session")
      await verifySession()
      const { createMemoryRouter, RouterProvider } = await import("react-router")
      const { MachineBuildsPage } = await import("../../src/features/machine-builds/machine-builds-page")
      const { Toaster } = await import("@aov/ui/components/sonner")
      const router = createMemoryRouter([{ path: "/machine-builds", element: <MachineBuildsPage /> }], {
        initialEntries: [address],
      })
      await render(
        <>
          <RouterProvider router={router} />
          <Toaster />
        </>,
      )
      await waitFor(() => document.querySelector(".hln-hero, .etp-page, [role='status']"), "The page is read")
      await flush()
      return { param: (key: string) => new URLSearchParams(router.state.location.search).get(key) }
    },
  }
}
