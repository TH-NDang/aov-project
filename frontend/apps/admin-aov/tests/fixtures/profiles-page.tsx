import { before, beforeEach } from "node:test"
import {
  emptyProfile,
  type CommunityProfile,
  type PlayerContent,
  type PlayerDirectoryEntry,
  type ProfileContent,
  type ProfileKind,
  type TeamContent,
  type TeamDirectoryEntry,
} from "@aov/community-contracts"
import { answerMediaQueries, flush, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { intersectionHarness } from "./intersection-observer"
import { fakeBackend, json, page, type ApiRequest, type Handler } from "./network"
import { sessionRoutes, signIn } from "./session"

const source = { label: "Liquipedia", url: "https://liquipedia.net/arenaofvalor/Solyx" }
const link = { label: "Facebook", url: "https://www.facebook.com/solyx" }

export const profile = (
  id: string,
  kind: ProfileKind,
  name: string,
  content: Partial<ProfileContent> = {},
  change: Partial<CommunityProfile> = {},
): CommunityProfile => ({
  id,
  version: 4,
  code: id,
  kind,
  entityId: null,
  content: { ...emptyProfile(name), links: [link], sources: [source], ...content },
  published: true,
  represented: false,
  followers: 0,
  updatedAt: "2026-12-01T00:00:00Z",
  ...change,
})

type Content = TeamContent | PlayerContent
type Kept = { id: string; version: number; content: Content }

export interface ProfilesState {
  capabilities: string[]
  pages: CommunityProfile[]
  /** The tournament records of the teams and the players. */
  teams: Kept[]
  players: Kept[]
  /** Who played for a team in its latest tournament. */
  lineup: TeamDirectoryEntry["lineup"]
  /** Answers a write before the backend does. */
  refuse?: Handler
}

const fresh = (): ProfilesState => ({
  capabilities: ["tournament:read", "tournament:write", "tournament:publish"],
  pages: [
    profile(
      "page-flash",
      "TEAM",
      "Team Flash",
      { country: "VN", avatarUrl: "https://img.example/flash.png" },
      {
        entityId: "flash",
      },
    ),
    profile("page-solyx", "TEAM", "SOLYX", { country: "TH", links: [] }, { entityId: "solyx", published: false }),
    profile("page-fish", "PLAYER", "Fish", { country: "VN" }, { entityId: "fish" }),
    profile("page-coach", "PERSON", "Coach", { country: "VN", personRoles: ["COACH"] }),
    profile("page-garena", "ORGANIZATION", "Garena", { country: "VN", biography: "kept" }),
    profile("page-aog", "CIRCUIT", "Arena of Glory"),
  ],
  teams: [
    {
      id: "flash",
      version: 7,
      content: { code: "flash", name: "Team Flash", country: "VN", logoUrl: "https://img.example/flash.png" },
    },
    { id: "solyx", version: 2, content: { code: "solyx", name: "SOLYX", country: "TH" } },
  ],
  players: [
    { id: "fish", version: 3, content: { code: "fish", nickname: "Fish", country: "VN", lane: "MID" } },
    { id: "myra", version: 1, content: { code: "myra", nickname: "Myra", country: "TH", lane: "JUNGLE" } },
  ],
  lineup: [],
})

const teamRow = ({ id, content }: Kept, lineup: TeamDirectoryEntry["lineup"]) =>
  ({
    ...(content as TeamContent),
    id,
    tournaments: 3,
    matches: 20,
    wins: 12,
    losses: 8,
    titles: 1,
    lineup: id === "flash" ? lineup : [],
    lineupTournament: { id: "aic", name: "AIC 2026" },
    lastActiveOn: "2026-12-20",
  }) satisfies TeamDirectoryEntry
const playerRow = ({ id, content }: Kept) =>
  ({
    careerStatus: "UNKNOWN",
    signatureHeroes: [],
    ...(content as PlayerContent),
    id,
    tournaments: 2,
    titles: 0,
  }) satisfies PlayerDirectoryEntry

/** The page of teams and players over a backend that keeps what is saved, fresh for every test. */
export function profilesPageTests() {
  let state = fresh()

  const answer = ({ method, pathname, url, body }: ApiRequest) => {
    const asked = (key: string) => url.searchParams.get(key) ?? ""
    const ids = (key: string) => asked(key).split(",").filter(Boolean)
    const sent = body as Record<string, never>
    const [, , area, id, verb] = pathname.split("/")
    if (pathname === "/admin/competitions/page-stats") return json([])
    if (pathname === "/admin/competitions") return page([])
    if (area === "pages" && !id && method === "GET") {
      const only = ids("entityIds")
      return page(
        state.pages.filter(
          (entry) =>
            (!asked("kind") || entry.kind === asked("kind")) &&
            (!only.length || only.includes(entry.entityId ?? "")) &&
            (asked("missing") !== "LINKS" || !entry.content!.links.length) &&
            (!asked("organizationId") || entry.content!.organizationId === asked("organizationId")) &&
            entry.content!.name.toLowerCase().includes(asked("q").toLowerCase()),
        ),
      )
    }
    if (area === "pages" && !id) {
      const { kind, code, content, entityId } = sent as unknown as CommunityProfile
      const made = profile(`page-${code}`, kind, "", content!, { version: 0, code, entityId, published: false })
      state.pages.push(made)
      return json(made, 201)
    }
    if (area === "pages") {
      const at = state.pages.findIndex((entry) => entry.id === id)
      const now = state.pages[at]
      if (!now) return undefined
      if (verb === "teams") return json([])
      if (verb === "delete") {
        state.pages.splice(at, 1)
        return json(null)
      }
      if (method === "GET") return json(now)
      state.pages[at] = {
        ...now,
        version: now.version! + 1,
        ...(method === "PUT" && { content: sent.content }),
        ...(verb && { published: verb === "publish" }),
      }
      return json(state.pages[at])
    }
    if (area !== "teams" && area !== "players") return undefined
    const kept = state[area]
    if (id === "directory" && verb === "facets") return json({ countries: {}, lanes: {}, statuses: {} })
    if (id === "directory") {
      const only = ids("ids")
      const rows = kept
        .filter((entry) => !only.length || only.includes(entry.id))
        .map((entry) => (area === "teams" ? teamRow(entry, state.lineup) : playerRow(entry)))
      return page<TeamDirectoryEntry | PlayerDirectoryEntry>(
        rows.filter((row) => asked("missing") !== "LOGO" || !("logoUrl" in row && row.logoUrl)),
      )
    }
    const record = kept.find((entry) => entry.id === id)
    if (record && method === "PUT") Object.assign(record, { content: sent.content, version: record.version + 1 })
    return record && json(record)
  }

  const backend = fakeBackend(
    (request) => sessionRoutes({ communityCapabilities: state.capabilities })(request),
    (request) => (request.method === "GET" ? undefined : state.refuse?.(request)),
    answer,
  )
  const dom = withDom({
    url: "http://localhost/teams",
    globals: ({ window }) => {
      window.HTMLElement.prototype.scrollIntoView = () => {}
      window.HTMLElement.prototype.scrollTo = () => {}
      return {
        fetch: backend.fetch,
        ResizeObserver: QuietResizeObserver,
        IntersectionObserver: intersectionHarness().Observer,
      }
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
    /** What the page wrote, in order: the method and the path, and the body on its own. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && !pathname.startsWith("/auth/"))
        .map(({ method, pathname, body }) => ({ to: `${method} ${pathname}`, body: body as Record<string, unknown> })),
    /** The addresses the lists asked for. */
    reads: () => backend.requests.filter(({ method }) => method === "GET").map(({ path }) => path),
    /** Opens an address of the app and waits for the list; what it returns reads the address. */
    async open(address = "/teams", { phone = false, readOnly = false, from }: OpenOptions = {}) {
      answerMediaQueries(dom.window, (query) => (/max-width/.test(query) ? phone : !phone))
      dom.window.HTMLElement.prototype.getBoundingClientRect = () => new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0)
      if (readOnly) state.capabilities = ["tournament:read"]
      const { createMemoryRouter, RouterProvider } = await import("react-router")
      const { ProfilesPage } = await import("../../src/features/community/profiles/profiles-page")
      const { PageRedirect } = await import("../../src/features/community/profiles/page-redirect")
      const router = createMemoryRouter(
        [
          { path: "/teams", element: <ProfilesPage part="teams" /> },
          { path: "/players", element: <ProfilesPage part="people" /> },
          { path: "/organizations", element: <ProfilesPage part="units" /> },
          { path: "/pages/:pageId", element: <PageRedirect /> },
        ],
        { initialEntries: [{ ...splitAddress(address), state: from && { back: from } }] },
      )
      await render(<RouterProvider router={router} />)
      await waitFor(() => document.querySelector("[data-entry], .pfl-state"), "The profiles are listed")
      await flush()
      return {
        address: () => router.state.location.pathname + router.state.location.search,
        param: (key: string) => new URLSearchParams(router.state.location.search).get(key),
      }
    },
  }
}

type OpenOptions = {
  phone?: boolean
  readOnly?: boolean
  /** Where the profile was opened from. */
  from?: { label: string; to: string }
}

const splitAddress = (address: string) => {
  const [pathname, search = ""] = address.split("?")
  return { pathname, search }
}
