import { before, beforeEach } from "node:test"
import { act, type ReactNode } from "react"
import { draftRepository } from "../../src/app/drafts/draft-store"
import { SECTIONS, type Content, type Revision } from "../../src/lib/hero-types"
import { answerMediaQueries, flush, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { fixtureContent } from "./hero-workspace-data"
import { fakeBackend, json, page, type ApiRequest, type Handler } from "./network"
import { sessionRoutes, signIn } from "./session"

const variant = (id: string, patchCode: string, rulesetOrdinal: number) => ({
  id,
  patchId: `patch-${id}`,
  seasonId: "season",
  patchCode,
  patchTitle: null,
  rulesetId: "rules",
  rulesetOrdinal,
  status: "PUBLISHED",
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
  ],
  seasonSchedules: [],
  seasons: [{ id: "season", regionId: "vn", code: "s4", displayName: "S4 2026", ordinal: 4 }],
  variants: [variant("new", "2026-12-10", 2), variant("old", "2026-11-26", 1)],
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

interface Version {
  revision: Revision
  content: Content
}
interface Hero {
  id: string
  roles: string[]
  positions: string[]
  versions: Version[]
}

/** The name, card images and text a hero needs before it can be published, under its own name. */
export function heroContent(name: string): Content {
  const content = structuredClone(fixtureContent)
  content.PROFILE!.translations[0]!.name = name
  content.MEDIA_BINDINGS = { bindings: { HEAD: "head", PORTRAIT: "portrait", SPLASH: "splash" }, sources: [] }
  return content
}

export const version = (heroId: string, change: Partial<Revision> = {}, content = heroContent(heroId)): Version => ({
  revision: {
    id: `${heroId}-1`,
    heroId,
    rulesetId: "rules",
    revisionNo: 1,
    version: 1,
    state: "PUBLISHED",
    cause: "GAME_PATCH",
    sections: {} as Revision["sections"],
    publicationSequence: 1,
    publishedAt: "2026-11-26T00:00:00Z",
    sourceRevisionId: null,
    effectiveFromPatchVariantId: "old",
    ...change,
  },
  content,
})
const draftOf = (heroId: string, content?: Content) =>
  version(
    heroId,
    {
      id: `${heroId}-2`,
      revisionNo: 2,
      state: "DRAFT",
      cause: "CONTENT_CORRECTION",
      publishedAt: null,
      sourceRevisionId: `${heroId}-1`,
    },
    content,
  )

export interface HeroPageState {
  capabilities: string[]
  heroes: Hero[]
  /** The heroes the patch in play changed. */
  changed: string[]
  /** The heroes with a warning left from their import. */
  warned: string[]
  /** Answers a write before the backend does. */
  refuse?: Handler
}

const fresh = (): HeroPageState => ({
  capabilities: ["catalog:read", "hero:write", "hero:publish"],
  heroes: [
    { id: "airi", roles: ["ASSASSIN"], positions: ["TOP"], versions: [version("airi")] },
    { id: "tulen", roles: ["MAGE"], positions: ["MID"], versions: [draftOf("tulen"), version("tulen")] },
    { id: "zuka", roles: ["WARRIOR"], positions: ["TOP"], versions: [version("zuka")] },
  ],
  changed: ["zuka"],
  warned: ["tulen"],
})

const wire = { PROFILE: "profile", OVERVIEW_RATINGS: "overviewRatings", COMBAT_STATS: "combatStats", SKILLS: "skills" }
const wireContent = (content: Content) =>
  Object.fromEntries(
    SECTIONS.map(([key]) => [
      { ...wire, SKINS: "skins", MEDIA_BINDINGS: "mediaBindings" }[key as keyof typeof wire] ?? key,
      content[key],
    ]),
  )

/** The heroes and their pages over a backend that keeps what is saved, fresh for every test. */
export function heroPageTests() {
  let state = fresh()
  const heroOf = (id: string) => state.heroes.find((hero) => hero.id === id)

  function writeDraft(hero: Hero, [draftId, action]: string[], sent: Record<string, unknown>) {
    const { expectedVersion, expectedDraftVersion, changeNote, ...value } = sent
    const at = hero.versions.findIndex(({ revision }) => revision.id === draftId)
    const { revision, content } = hero.versions[at]!
    if ((expectedVersion ?? expectedDraftVersion) !== revision.version)
      return json({ code: "HERO_REVISION_VERSION_CONFLICT", detail: "Version conflict" }, 409)
    const section = SECTIONS.find(([, slug]) => slug === action)?.[0]
    const states: Record<string, Revision["state"]> = { publish: "PUBLISHED", discard: "DISCARDED" }
    hero.versions[at] = {
      revision: { ...revision, version: revision.version + 1, state: states[action!] ?? revision.state },
      content: section ? { ...content, [section]: value } : content,
    }
    return json(hero.versions[at]!.revision)
  }
  function startDraft(hero: Hero, sent: Record<string, unknown>) {
    const source = hero.versions.find(({ revision }) => revision.id === sent.sourceRevisionId)!
    const draft = draftOf(hero.id, structuredClone(source.content))
    draft.revision = {
      ...draft.revision,
      cause: sent.cause as Revision["cause"],
      effectiveFromPatchVariantId:
        (sent.effectiveFromPatchVariantId as string | null) ?? source.revision.effectiveFromPatchVariantId,
    }
    hero.versions = [draft, ...hero.versions]
    return json(draft.revision)
  }
  const answer = ({ method, pathname, url, body }: ApiRequest) => {
    const { searchParams } = url
    const [, , area, id, part, key, ...rest] = pathname.split("/")
    const sent = (body ?? {}) as Record<string, unknown>
    if (pathname === "/admin/publication-overview") return json(overview)
    if (pathname === "/admin/rulesets") return json([{ id: "rules", code: "Shared gameplay", description: null }])
    if (pathname === "/regions") return json([{ id: "vn", code: "VN", displayName: "Việt Nam" }])
    if (pathname === "/users/me") return json({ locale: "vi-VN" })
    if (pathname === "/heroes")
      return json({
        page: {
          items: state.heroes.map(({ id, roles, positions }) => ({ id, code: id, name: id, roles, positions })),
          page: 0,
          size: 100,
          totalElements: state.heroes.length,
        },
      })
    if (pathname === "/admin/heroes" && searchParams.get("hasWarnings"))
      return page(state.heroes.filter(({ id }) => state.warned.includes(id)))
    if (area === "patch-variants" && part === "hero-changes")
      return json(state.changed.map((heroId) => ({ id: `change-${heroId}`, heroId, overallKind: "BUFF", changes: [] })))
    if (pathname === "/admin/heroes/publish-readiness")
      return json(
        state.heroes.map(({ id, versions }) => ({
          id,
          code: id,
          names: versions[0]!.content.PROFILE!.translations.map(({ locale, name }) => ({ locale, name })),
          headUrl: null,
          formIds: [],
          revisions: versions.map(({ revision }) => revision),
          drafts: versions
            .filter(({ revision }) => revision.state === "DRAFT")
            .map(({ revision, content }) => ({
              revisionId: revision.id,
              observedStats: false,
              skinsSaved: !!content.SKINS,
              profile: content.PROFILE,
              overviewRatings: content.OVERVIEW_RATINGS,
              combatStats: content.COMBAT_STATS,
              skills: content.SKILLS,
              mediaBindings: content.MEDIA_BINDINGS,
            })),
        })),
      )
    const hero = area === "heroes" && id ? heroOf(id) : undefined
    if (!hero) return undefined
    if (part === "forms") return json({ holder: null, forms: [], version: 0 })
    if (part === "skill-images") return page([])
    if (part === "drafts" && method === "POST" && !key) return startDraft(hero, sent)
    if (part === "drafts") return writeDraft(hero, [key!, ...rest], sent)
    if (part !== "revisions") return undefined
    if (!key) return json(hero.versions.map(({ revision }) => revision))
    const read = hero.versions.find(({ revision }) => revision.id === key)
    if (!read) return undefined
    if (rest[0] === "draft-changes") {
      const source = hero.versions.find(({ revision }) => revision.id === read.revision.sourceRevisionId)!
      return json({ before: wireContent(source.content), after: wireContent(read.content) })
    }
    if (rest[0] === "skill-text")
      return json({ revisionId: "", patchVariantId: "", patchCode: "", newest: true, patches: [] })
    return rest.length ? undefined : json({ revision: read.revision, content: wireContent(read.content) })
  }
  const backend = fakeBackend(
    (request) => sessionRoutes({ capabilities: state.capabilities })(request),
    (request) => (request.method === "GET" ? undefined : state.refuse?.(request)),
    answer,
  )
  const dom = withDom({
    url: "http://localhost/hero",
    globals: ({ window }) => {
      window.HTMLElement.prototype.scrollIntoView = () => {}
      window.HTMLElement.prototype.scrollTo = () => {}
      return { fetch: backend.fetch, FormData: window.FormData, ResizeObserver: QuietResizeObserver }
    },
  })
  before(signIn)
  beforeEach(async () => {
    state = fresh()
    dom.window.localStorage.clear()
    for (const key of Object.keys(draftRepository.store.getState().slots)) await draftRepository.remove(key)
    draftRepository.store.setState({ slots: {}, onDevice: [] })
    backend.requests.length = 0
  })

  return {
    /** What the backend holds, to set up before the page opens and to read after. */
    get state() {
      return state
    },
    content: (heroId: string) => heroOf(heroId)!.versions[0]!.content,
    /** What the page wrote, in order. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && !pathname.startsWith("/auth/"))
        .map(({ method, pathname, body }) => ({ method, pathname, body: body as Record<string, unknown> })),
    /** Opens an address of the heroes; the returned router reads where the page is and goes elsewhere. */
    async open(address = "/hero", { phone = false } = {}) {
      answerMediaQueries(dom.window, (query) => /max-width/.test(query) === phone)
      // jsdom measures nothing, which counts as a wide page.
      dom.window.HTMLElement.prototype.getBoundingClientRect = () => new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0)
      const { verifySession } = await import("../../src/app/auth/session")
      await verifySession()
      const { createMemoryRouter, RouterProvider } = await import("react-router")
      const { HeroLibraryPage } = await import("../../src/features/publishing/pages/hero-library-page")
      const { PublishingPage } = await import("../../src/features/publishing/pages/publishing-page")
      const route = (path: string, element: ReactNode) => ({ path, element })
      const router = createMemoryRouter(
        [
          {
            path: "/hero",
            element: <HeroLibraryPage />,
            children: [
              { index: true, element: null },
              route(":heroId/translations", <PublishingPage translationMode />),
              route(":heroId", <PublishingPage />),
            ],
          },
        ],
        { initialEntries: [address] },
      )
      await render(<RouterProvider router={router} />)
      return {
        go: async (to: string) => {
          await act(async () => router.navigate(to))
          await flush()
        },
        at: () => router.state.location.pathname + router.state.location.search,
        param: (key: string) => new URLSearchParams(router.state.location.search).get(key),
      }
    },
    /** Opens a hero's page and waits for its content. */
    async openHero(heroId: string, query = "") {
      const router = await this.open(`/hero/${heroId}${query}`)
      await waitFor(() => document.querySelector('[aria-label="Nội dung tướng"]'), "The hero's page opens")
      return router
    },
  }
}
