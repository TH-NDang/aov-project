import { before, beforeEach } from "node:test"
import type { RankingDetail, RankingMetric, ReviewValue } from "../../src/features/ranking/ranking-api"
import { answerMediaQueries, flush, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { fakeBackend, json, noContent, page, type ApiRequest, type Handler } from "./network"
import { hero, snapshot, value } from "./ranking-data"
import { sessionRoutes, signIn } from "./session"

export interface RankingState {
  capabilities: string[]
  /** The newest first. */
  snapshots: RankingDetail[]
  /** Answers a request before the backend does. */
  refuse?: Handler
}

const fresh = (): RankingState => ({
  capabilities: ["hero:write", "catalog:read"],
  snapshots: [
    snapshot("now", [
      hero("toro", "Toro", [49.42, 21, 2], [value("KILLS", 3.12)]),
      hero("zanis", "Triệu Vân", [55.39, 34.17, 13.47], [value("KILLS", 7.46)], "WARRIOR"),
      hero("quillen", "Quillen", [50.77, 7.65, 1.76], [value("KILLS", null)], "ASSASSIN"),
    ]),
    snapshot(
      "before",
      [
        hero("toro", "Toro", [48.9, 20, 5], [value("KILLS", 3)]),
        hero("zanis", "Triệu Vân", [56, 30, 13], [value("KILLS", 7)], "WARRIOR"),
        hero("aya", "Aya", [46, 9, 74]),
      ],
      { capturedAt: "2026-11-11T00:00:00Z", confirmedAt: "2026-11-12T00:00:00Z" },
    ),
  ],
})

function summaryOf({ heroes, images: _, sourceRun: _run, sourceNote: _note, createdAt: _at, ...rest }: RankingDetail) {
  const values = heroes.flatMap((entry) => entry.values)
  return { ...rest, valueCount: values.length, needsReviewCount: values.filter((entry) => entry.needsReview).length }
}

/** The hero meta page over a backend that keeps what is saved, fresh for every test. */
export function rankingPageTests() {
  let state = fresh()

  const answer = ({ method, pathname, body }: ApiRequest) => {
    if (pathname === "/admin/ranking-snapshots") return page(state.snapshots.map(summaryOf))
    if (pathname === "/heroes") return json({ page: { items: [], page: 0, size: 100, totalElements: 0 } })
    if (pathname === "/admin/source-files/links") {
      const link = (sha256: string) => ({
        sha256,
        url: `https://bucket.test/${sha256}`,
        expiresAt: "2099-01-01T00:00:00Z",
      })
      return json({ items: (body as { sha256: string[] }).sha256.map(link), missing: [] })
    }
    const [, , , id, part, heroId, , metric] = pathname.split("/")
    const at = state.snapshots.findIndex((entry) => entry.id === id)
    const found = state.snapshots[at]
    if (!found) return undefined
    if (method === "DELETE") {
      state.snapshots.splice(at, 1)
      return noContent()
    }
    if (part === "confirm") {
      const { openValues = 0 } = body as { openValues?: number }
      if (openValues !== summaryOf(found).needsReviewCount) return json({ code: "OPEN", detail: "Còn số trống." }, 409)
      found.confirmedAt = "2026-12-22T00:00:00Z"
      found.version += 1
      return json(summaryOf(found))
    }
    if (part !== "heroes") return json({ ...found, ...summaryOf(found) })
    const target = found.heroes
      .find((entry) => entry.heroId === heroId)!
      .values.find((entry) => entry.metric === metric)!
    const sent = body as ReviewValue
    if (sent.expectedVersion !== target.version) return json({ code: "CONFLICT", detail: "Số này vừa được đổi." }, 409)
    Object.assign(target, { number: sent.number, needsReview: sent.needsReview, note: sent.note })
    target.version += 1
    // As the backend does: a number that waits again takes its snapshot off the Wiki.
    if (sent.needsReview) found.confirmedAt = null
    return json({ value: { ...target }, snapshot: summaryOf(found) })
  }

  const backend = fakeBackend(
    (request) => sessionRoutes({ capabilities: state.capabilities })(request),
    (request) => state.refuse?.(request),
    answer,
  )
  const dom = withDom({
    url: "http://localhost/ranking",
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
    /** A number as the backend holds it now, in the newest snapshot. */
    value: (heroId: string, metric: RankingMetric) =>
      state.snapshots[0]!.heroes.find((entry) => entry.heroId === heroId)!.values.find(
        (entry) => entry.metric === metric,
      )!,
    /** What the page wrote, in order. Asking for links is reading. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && !/^\/auth\/|\/links$/.test(pathname))
        .map(({ method, pathname }) => `${method} ${pathname}`),
    /** Opens the page and waits for its heroes; what it returns reads the address. */
    async open(address = "/ranking", { phone = false } = {}) {
      answerMediaQueries(dom.window, (query) => (/max-width/.test(query) ? phone : !phone))
      dom.window.HTMLElement.prototype.getBoundingClientRect = () => new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0)
      const { verifySession } = await import("../../src/app/auth/session")
      await verifySession()
      const { createMemoryRouter, RouterProvider } = await import("react-router")
      const { RankingPage } = await import("../../src/features/ranking/ranking-page")
      const { Toaster } = await import("@aov/ui/components/sonner")
      const router = createMemoryRouter([{ path: "/ranking", element: <RankingPage /> }], { initialEntries: [address] })
      await render(
        <>
          <RouterProvider router={router} />
          <Toaster />
        </>,
      )
      await waitFor(() => document.querySelector(".rkt tbody tr, .rkl"), "The heroes are listed")
      await flush()
      return { param: (key: string) => new URLSearchParams(router.state.location.search).get(key) }
    },
  }
}
