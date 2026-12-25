import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { act } from "react"
import type { JSDOM } from "jsdom"
import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, useLocation } from "react-router"
import {
  filterReadinessRows,
  readinessFilter,
  readinessRows,
  readinessSummary,
} from "../src/features/publishing/model/publish-readiness"
import { heroFixLocation, readHeroLocation } from "../src/features/publishing/model/hero-location"
import type { Revision } from "@/lib/hero-types"
import { intersectionHarness } from "./fixtures/intersection-observer"
import { createWindow, installWindow, waitFor } from "./fixtures/dom"
import { type HeroPublishReadiness } from "@/lib/api/publishing-api"

const standard = "standard"
const revision = (
  heroId: string,
  id: string,
  state: Revision["state"],
  revisionNo = 1,
  ruleset = standard,
): Revision => ({
  id,
  heroId,
  rulesetId: ruleset,
  revisionNo,
  state,
  version: 1,
  cause: "DATA_BASELINE",
  sections: {} as Revision["sections"],
  publicationSequence: null,
  publishedAt: null,
  sourceRevisionId: null,
  effectiveFromPatchVariantId: "patch-published",
})
const completeDraft = (revisionId: string): HeroPublishReadiness["drafts"][number] => ({
  revisionId,
  observedStats: true,
  skinsSaved: true,
  profile: { translations: [{ locale: "vi-VN", name: "Tướng" }], roles: ["MAGE"] },
  overviewRatings: { scaleCode: "GAME_OVERVIEW_10", survivability: 5, attackDamage: 5, skillEffects: 5, difficulty: 5 },
  combatStats: { values: [] },
  skills: { skills: [{ skillKey: "a", translations: [{ locale: "vi-VN", name: "A", description: "Mô tả" }] }] },
  mediaBindings: { bindings: { HEAD: "h", PORTRAIT: "p", SPLASH: "s" } },
})
const hero = (code: string, name: string, patch: Partial<HeroPublishReadiness> = {}): HeroPublishReadiness => ({
  id: code,
  code,
  names: [{ locale: "vi-VN", name }],
  headUrl: null,
  revisions: [],
  drafts: [],
  holderId: null,
  formKey: null,
  formIds: [],
  ...patch,
})

/** One of each state an editor has to tell apart. */
const heroes: HeroPublishReadiness[] = [
  hero("airi", "Airi", { revisions: [revision("airi", "airi-1", "DRAFT")], drafts: [completeDraft("airi-1")] }),
  hero("butterfly", "Bướm Đêm", {
    revisions: [revision("butterfly", "butterfly-2", "DRAFT", 2), revision("butterfly", "butterfly-1", "PUBLISHED")],
    drafts: [completeDraft("butterfly-2")],
  }),
  hero("capheny", "Capheny", {
    revisions: [revision("capheny", "capheny-1", "DRAFT")],
    drafts: [{ ...completeDraft("capheny-1"), mediaBindings: { bindings: { HEAD: "h" } }, skills: { skills: [] } }],
  }),
  hero("dirak", "Dirak", {
    revisions: [{ ...revision("dirak", "dirak-1", "DRAFT"), effectiveFromPatchVariantId: "patch-draft" }],
    drafts: [completeDraft("dirak-1")],
  }),
  hero("eland", "Eland", {
    names: [],
    revisions: [revision("eland", "eland-2", "PUBLISHED", 2), revision("eland", "eland-1", "PUBLISHED")],
  }),
  hero("fennik", "Fennik", { names: [] }),
]
const overview = {
  variants: [
    {
      id: "patch-published",
      patchId: "1",
      patchCode: "2026-10-30",
      rulesetId: standard,
      rulesetOrdinal: 1,
      seasonId: "season",
      status: "PUBLISHED",
    },
    {
      id: "patch-draft",
      patchId: "2",
      patchCode: "2026-11-15",
      rulesetId: standard,
      rulesetOrdinal: 2,
      seasonId: "season",
      status: "DRAFT",
    },
  ],
} as Parameters<typeof readinessRows>[1]
const rows = readinessRows(heroes, overview, "vi-VN")
const byCode = (code: string) => rows.find((row) => row.code === code)!
const codes = (filter: Parameters<typeof filterReadinessRows>[1]) =>
  filterReadinessRows(rows, filter).map((row) => row.code)

test("each hero reads as published or not, with its draft judged by the shared rules", () => {
  assert.deepEqual(
    rows.map((row) => [row.code, row.status, !!row.published, !!row.draft]),
    [
      ["airi", "READY", false, true],
      ["butterfly", "READY", true, true],
      ["capheny", "BLOCKED", false, true],
      ["dirak", "BLOCKED", false, true],
      ["eland", "NO_DRAFT", true, false],
      ["fennik", "NO_DRAFT", false, false],
    ],
  )
  assert.deepEqual(
    byCode("capheny").blockers.map(({ key }) => key),
    ["SKILLS", "MEDIA_BINDINGS"],
  )
  assert.equal(byCode("eland").published?.id, "eland-2", "the newest published revision is the one shown")
  assert.equal(byCode("eland").name, "eland", "a hero without a profile falls back to its code")
  assert.equal(byCode("eland").publishedPatch?.patchCode, "2026-10-30")
})

test("a draft waiting for its patch links to where the patch can be published", () => {
  assert.deepEqual(
    byCode("dirak").blockers.map(({ key }) => key),
    ["PATCH"],
  )
  assert.deepEqual(byCode("dirak").patchLink, {
    to: "/game-configuration?season=season&patch=patch-draft",
    code: "2026-11-15",
  })
  assert.equal(byCode("airi").patchLink, undefined)
})

test("a hero with data in two rulesets gets a row for each", () => {
  const [first, second] = readinessRows(
    [
      hero("airi", "Airi", {
        revisions: [revision("airi", "a-draft", "DRAFT"), revision("airi", "b-live", "PUBLISHED", 1, "alternate")],
        drafts: [completeDraft("a-draft")],
      }),
    ],
    overview,
    "vi-VN",
  )
  assert.deepEqual([first.rulesetId, first.status, !!first.published], [standard, "READY", false])
  assert.deepEqual([second.rulesetId, second.status, !!second.published], ["alternate", "NO_DRAFT", true])
  assert.notEqual(first.rowKey, second.rowKey)
})

test("the filters narrow together and search ignores accents", () => {
  const all = { q: "", unpublished: false, draft: "" as const }
  assert.deepEqual(codes(all), ["airi", "butterfly", "capheny", "dirak", "eland", "fennik"])
  assert.deepEqual(codes({ ...all, unpublished: true }), ["airi", "capheny", "dirak", "fennik"])
  assert.deepEqual(codes({ ...all, draft: "ready" }), ["airi", "butterfly"])
  assert.deepEqual(codes({ ...all, draft: "blocked" }), ["capheny", "dirak"])
  assert.deepEqual(codes({ ...all, unpublished: true, draft: "ready" }), ["airi"])
  assert.deepEqual(codes({ ...all, q: "buom dem" }), ["butterfly"])
  assert.deepEqual(codes({ ...all, q: " CAPH " }), ["capheny"])
  assert.deepEqual(codes({ ...all, q: "buom", unpublished: true }), [])
})

test("filters are read from the address and nothing else counts as a filter", () => {
  assert.deepEqual(readinessFilter(new URLSearchParams("published=false&draft=ready&q=air")), {
    q: "air",
    unpublished: true,
    draft: "ready",
  })
  assert.deepEqual(readinessFilter(new URLSearchParams("published=true&draft=everything")), {
    q: "",
    unpublished: false,
    draft: "",
  })
})

test("the summary counts each state and ranks the most common blockers first", () => {
  const summary = readinessSummary([
    ...rows,
    ...readinessRows(
      [
        hero("gildur", "Gildur", {
          revisions: [revision("gildur", "gildur-1", "DRAFT")],
          drafts: [{ ...completeDraft("gildur-1"), mediaBindings: null }],
        }),
      ],
      overview,
      "vi-VN",
    ),
  ])
  assert.deepEqual(
    [summary.total, summary.unpublished, summary.ready, summary.readyUnpublished, summary.blocked, summary.noDraft],
    [7, 5, 2, 1, 3, 2],
  )
  assert.equal(summary.blockers[0].key, "MEDIA_BINDINGS")
  assert.equal(summary.blockers[0].count, 2)
  assert.deepEqual(
    summary.blockers.map(({ count }) => count),
    [2, 1, 1],
  )
})

test("a blocker opens its hero on the matching tab and section", () => {
  for (const [key, tab] of [
    ["PROFILE", "overview"],
    ["OVERVIEW_RATINGS", "overview"],
    ["COMBAT_STATS", "overview"],
    ["SKILLS", "skills"],
    ["SKINS", "skins"],
    ["MEDIA_BINDINGS", "media"],
  ] as const) {
    const { pathname, searchParams } = new URL(heroFixLocation("hero-id", "draft-id", key), "http://localhost")
    const location = readHeroLocation(searchParams)
    assert.equal(pathname, "/hero/hero-id")
    assert.equal(searchParams.get("fix"), key)
    assert.deepEqual([location.view, location.tab, location.section], ["overview", tab, key])
  }
})

// The session client keeps the first fetch it is loaded with, so every test answers through this one.
let answer: typeof fetch = () => Promise.reject(new Error("No test is running"))
const routedFetch: typeof fetch = (input, init) => answer(input, init)

async function withDocument(
  fetcher: typeof fetch,
  observer: unknown,
  run: (ui: {
    dom: JSDOM
    document: Document
    show: (element: React.ReactElement, entry: string) => Promise<void>
    waitFor: (condition: () => boolean, message: string) => Promise<void>
    click: (element: HTMLElement) => Promise<void>
    search: () => string
    /** Where the page went last, with its path. */
    address: () => string
  }) => Promise<void>,
) {
  answer = fetcher
  const dom = createWindow("http://localhost/hero/publish-readiness")
  Object.defineProperty(dom.window, "matchMedia", {
    value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  })
  let restoreGlobals = () => {}
  restoreGlobals = installWindow(dom.window, {
    fetch: routedFetch,
    IntersectionObserver: observer,
  })
  const { createRoot } = await import("react-dom/client")
  const { verifySession, logout } = await import("../src/app/auth/session")
  const reactRoot = createRoot(dom.window.document.getElementById("root")!)
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  let location = { pathname: "", search: "" }
  function ShowLocation() {
    location = useLocation()
    return null
  }
  try {
    await verifySession()
    await run({
      dom,
      document: dom.window.document,
      show: (element, entry) =>
        act(async () =>
          reactRoot.render(
            <MemoryRouter initialEntries={[entry]}>
              <QueryClientProvider client={cache}>
                <ShowLocation />
                {element}
              </QueryClientProvider>
            </MemoryRouter>,
          ),
        ),
      waitFor: async (condition, message) => {
        await waitFor(condition, { message, timeout: 5000 })
      },
      click: (element) => act(async () => element.click()),
      search: () => location.search,
      address: () => location.pathname + location.search,
    })
  } finally {
    await act(async () => reactRoot.unmount())
    await logout()
    cache.clear()
    restoreGlobals()
    dom.window.close()
  }
}

test("the overview page loads once, keeps filters in the address, reveals rows on scroll and opens a fix", async () => {
  const intersections = intersectionHarness()
  const many = [
    ...heroes,
    ...Array.from({ length: 40 }, (_, index) => {
      const code = `extra-${index}`
      return hero(code, code, {
        revisions: [revision(code, `${code}-1`, "DRAFT")],
        drafts: [completeDraft(`${code}-1`)],
      })
    }),
  ]
  const requests: string[] = []
  const fetcher: typeof fetch = async (input) => {
    const path = new URL(String(input), "http://localhost").pathname.replace("/api/wiki/v1", "")
    requests.push(path)
    if (path === "/auth/refresh") return Response.json({ accessToken: "readiness-fixture", expiresIn: 3600 })
    if (path === "/auth/logout") return new Response(null, { status: 204 })
    if (path === "/admin/me")
      return Response.json({
        issuer: "fixture",
        subject: "reader",
        type: "HUMAN",
        displayName: "Reader",
        capabilities: ["catalog:read"],
      })
    if (path === "/admin/heroes/publish-readiness") return Response.json(many)
    if (path === "/admin/publication-overview")
      return Response.json({
        asOf: "2026-11-07T00:00:00Z",
        rulesets: [{ id: standard, code: "aov", description: "" }],
        markets: [],
        seasons: [],
        seasonSchedules: [],
        releases: [],
        assignments: [],
        ...overview,
      })
    if (path === "/users/me") return Response.json({ locale: "vi-VN" })
    return Response.json({ code: "NOT_FOUND", detail: "Not in this test" }, { status: 404 })
  }
  await withDocument(fetcher, intersections.Observer, async ({ document, show, waitFor, click, search, address }) => {
    const { PublishReadinessPage } = await import("../src/features/publishing/pages/publish-readiness-page")
    const rendered = () =>
      [...document.querySelectorAll('tbody button[aria-label^="Xem tướng "]')].map((button) =>
        button.getAttribute("aria-label")!.replace("Xem tướng ", ""),
      )
    const toggle = (name: RegExp) =>
      [...document.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")].find((button) =>
        name.test(button.textContent ?? ""),
      )!
    await show(<PublishReadinessPage />, "/hero/publish-readiness")
    await waitFor(() => rendered().length > 0, "rows appear once the data is in")

    assert.equal(requests.filter((path) => path === "/admin/heroes/publish-readiness").length, 1)
    assert.ok(!requests.some((path) => /^\/admin\/heroes\/[^/]+\/revisions/.test(path)), "no request per hero")
    assert.equal(rendered().length, 25, "the first rows only, the rest as the reader scrolls")
    assert.match(document.querySelector('section [role="status"]')!.textContent ?? "", /46 \/ 46/)

    await act(async () => intersections.intersect(document.querySelector('[aria-label="Đang hiện thêm tướng…"]')!))
    await waitFor(() => rendered().length === 46, "scrolling reveals the remaining rows")

    await click(toggle(/Chưa xuất bản/))
    assert.match(search(), /published=false/)
    assert.ok(!rendered().includes("butterfly"), "a published hero leaves the not yet published filter")
    assert.ok(!rendered().includes("eland"))

    await click(toggle(/Sẵn sàng xuất bản/))
    assert.match(search(), /draft=ready/)
    assert.ok(rendered().includes("airi"))
    assert.ok(!rendered().includes("capheny"), "a blocked draft leaves the ready filter")

    await click(toggle(/Còn thiếu/))
    assert.match(search(), /draft=blocked/)
    assert.doesNotMatch(search(), /draft=ready/)
    assert.deepEqual(rendered(), ["capheny", "dirak"])
    assert.match(document.body.textContent ?? "", /Thiếu nhiều nhất/)

    const patch = document.querySelector<HTMLAnchorElement>('tbody a[href*="game-configuration"]')!
    assert.match(patch.textContent ?? "", /2026-11-15/)
    assert.equal(patch.getAttribute("href"), "/game-configuration?season=season&patch=patch-draft")

    await click(
      [...document.querySelectorAll<HTMLButtonElement>("tbody li button")].find((button) =>
        /Head, Portrait/.test(button.textContent ?? ""),
      )!,
    )
    assert.equal(
      address(),
      "/hero/capheny?revision=capheny-1&view=overview&tab=media&section=MEDIA_BINDINGS&fix=MEDIA_BINDINGS",
    )
  })
})
