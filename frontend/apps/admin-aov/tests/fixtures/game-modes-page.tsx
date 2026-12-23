import { readFileSync } from "node:fs"
import { before, beforeEach } from "node:test"
import { act, type ReactNode } from "react"
import type {
  AdminLineup,
  GuideContent,
  ModeContent,
  ModeGroup,
  Revision,
  Versioned,
} from "../../src/features/game-modes/game-mode-api"
import { guideContentFromManifest, type GuideManifest } from "../../src/features/game-modes/game-mode-import"
import { answerMediaQueries, flush, QuietResizeObserver, render, withDom } from "./dom"
import { intersectionHarness } from "./intersection-observer"
import { fakeBackend, json, page, type ApiRequest, type Handler } from "./network"
import { sessionRoutes, signIn } from "./session"

/** One version of a mode, its guide or its map. */
interface Version<C = unknown> {
  revision: Revision
  content: C
}

export interface ModesState {
  capabilities: string[]
  /** The modes in the order readers get them. */
  modes: { id: string; code: string }[]
  /** The versions of `<mode>`, `<mode>/auto-chess` and `<mode>/map`, the newest first. */
  versions: Record<string, Version[]>
  lineups: AdminLineup[]
  /** Answers a request before the backend does. */
  refuse?: Handler
}

const version = <C,>(content: C, revision: Partial<Revision> = {}): Version<C> => ({
  revision: {
    id: `rev-${revision.revisionNo ?? 1}`,
    revisionNo: 1,
    state: "PUBLISHED",
    version: 1,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    ...revision,
  },
  content,
})

export const modeContent = (name: string, group: ModeGroup, rest: Partial<ModeContent> = {}): ModeContent => ({
  name,
  group,
  availability: { status: "ALWAYS_OPEN", observedOn: "2026-11-08" },
  artAssetId: `art-${name}`,
  guideKind: "NONE",
  rules: [],
  heroes: [],
  specialItems: [],
  sources: [],
  ...rest,
})

/** The small encyclopedia sample: 2 traits, 3 units, 1 item group with 2 items, 1 blessing, 1 quest, 1 lineup. */
export const guideSample = (): GuideContent =>
  guideContentFromManifest(
    JSON.parse(readFileSync(new URL("./game-modes/bach-khoa.json", import.meta.url), "utf8")) as GuideManifest,
    new Map(),
  )

const lineup = (index: number): AdminLineup => ({
  id: `lineup-${index}`,
  name: `Đội hình ${index}`,
  units: [],
  emblems: [],
  status: "VISIBLE",
  authorSubject: "player-subject",
  version: 1,
  likes: index,
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
})

const fresh = (): ModesState => ({
  capabilities: ["gamemode:write", "gamemode:publish"],
  modes: ["5v5", "3v3", "1v1", "co-lien-quan", "dau-moc"].map((code) => ({ id: code, code })),
  versions: {
    "5v5": [version(modeContent("5v5", "PVP"))],
    "3v3": [version(modeContent("3v3", "PVP", { artAssetId: null }))],
    "1v1": [version(modeContent("1v1", "PVP"))],
    "co-lien-quan": [version(modeContent("Cờ Liên Quân", "ENTERTAINMENT", { guideKind: "AUTO_CHESS" }))],
    "dau-moc": [
      version(
        modeContent("Đấu móc", "ENTERTAINMENT", {
          summary: "Kéo đối phương rồi hạ gục.",
          duration: { minMinutes: 8, maxMinutes: 10 },
          rules: [
            { group: "Cách thắng", title: "Điểm hạ gục", body: "Đủ 50 điểm thì thắng." },
            { group: "Cách thắng", title: "Hòa điểm", body: "Hạ gục kế tiếp quyết định." },
            { group: "Luật riêng", title: "Móc kéo", body: "- Trúng địch thì kéo về." },
          ],
        }),
        { revisionNo: 2, changeNote: "Sửa giới thiệu" },
      ),
      version(modeContent("Đấu móc", "ENTERTAINMENT", { summary: "Bản cũ." })),
    ],
    "co-lien-quan/auto-chess": [version(guideSample(), { state: "DRAFT", version: 4 })],
  },
  lineups: Array.from({ length: 45 }, (_, index) => lineup(index + 1)),
})

/** What each kind of content lacks before it can be published, the few rules of the backend the screens show. */
function missing(key: string, content: unknown) {
  if (key.endsWith("/map")) return []
  if (key.endsWith("/auto-chess"))
    return (content as GuideContent).units.flatMap((unit, at) => (unit.name ? [] : [`units[${at}].traitCodes`]))
  const mode = content as ModeContent
  return [...(mode.group ? [] : ["group"]), ...(mode.availability?.status ? [] : ["availability.status"])]
}

/** The game modes, their guide and their map over a backend that keeps what is saved, fresh for every test. */
export function gameModesTests() {
  let state = fresh()

  const image = (assetId: string) => ({
    assetId,
    versionId: `${assetId}-1`,
    url: `https://img.example/${assetId}`,
    width: 600,
    height: 336,
  })
  const shown = (key: string, found: Version): Versioned<unknown> => {
    const [id] = key.split("/")
    const { code } = state.modes.find((mode) => mode.id === id)!
    const art = (found.content as Partial<ModeContent>).artAssetId
    return {
      ...(key === id ? { id, code } : { modeId: id, modeCode: code }),
      ...structuredClone(found),
      hasPublished: state.versions[key]!.some(({ revision }) => revision.state === "PUBLISHED"),
      missingFields: missing(key, found.content),
      images: art ? { [art]: image(art) } : {},
    }
  }
  const states = (key: string) => {
    const of = (wanted: string) => state.versions[key]?.find(({ revision }) => revision.state === wanted)?.revision
    return state.versions[key] ? { published: of("PUBLISHED") ?? null, draft: of("DRAFT") ?? null } : null
  }
  const summary = ({ id, code }: ModesState["modes"][number]) => {
    const { name, group, guideKind, artAssetId } = state.versions[id]![0]!.content as ModeContent
    return {
      id,
      code,
      name,
      group,
      guideKind,
      art: artAssetId ? image(artAssetId) : null,
      ...states(id),
      guide: states(`${id}/auto-chess`),
      map: states(`${id}/map`),
    }
  }

  const upload = ({ pathname }: ApiRequest) => {
    if (pathname === "/admin/media/assets") return json({ id: "new-art" })
    if (pathname.endsWith("/version-uploads"))
      return json({ uploadId: "up", uploadUrl: "https://bucket.test/up", method: "PUT", headers: {} })
    if (pathname === "/up") return new Response()
    return json({ assetId: "new-art", current: true })
  }

  const answer = (request: ApiRequest) => {
    const { method, pathname, url } = request
    if (pathname.startsWith("/admin/media/") || pathname === "/up") return upload(request)
    if (pathname === "/heroes") return json({ page: { items: [], page: 0, size: 100, totalElements: 0 } })
    if (!pathname.startsWith("/admin/game-modes")) return undefined
    const sent = request.body as {
      ids: string[]
      code: string
      name: string
      group: ModeGroup
      content?: unknown
      changeNote?: string
      expectedVersion: number
    }
    const path = pathname.split("/").slice(3)
    if (!path.length && method === "GET") return json(state.modes.map(summary))
    if (!path.length) {
      const { code, name, group } = sent
      state.modes.push({ id: code, code })
      state.versions[code] = [
        version(modeContent(name, group, { availability: null, artAssetId: null }), { state: "DRAFT", version: 0 }),
      ]
      return json(shown(code, state.versions[code]![0]!), 201)
    }
    if (path[0] === "order") {
      const moved = sent.ids.map((id) => state.modes.find((mode) => mode.id === id)!)
      state.modes = state.modes.map((mode) => (sent.ids.includes(mode.id) ? moved.shift()! : mode))
      return json(state.modes.map(summary))
    }
    const [id = "", ...rest] = path
    if (rest[1] === "community-lineups") return lineups(request, rest[2])
    const key = rest[0] === "auto-chess" || rest[0] === "map" ? `${id}/${rest.shift()}` : id
    const kept = state.versions[key]
    const [area, revisionId, verb] = rest
    if (method === "GET") {
      if (area === "revisions" && !revisionId) return json(kept!.map(({ revision }) => revision))
      const found = revisionId ? kept?.find(({ revision }) => revision.id === revisionId) : kept?.[0]
      return found ? json(shown(key, found)) : json({ code: "NOT_FOUND", detail: "Chưa có." }, 404)
    }
    if (!revisionId) {
      const no = (kept?.[0]?.revision.revisionNo ?? 0) + 1
      const made = version(structuredClone(sent.content ?? kept?.[0]?.content), {
        revisionNo: no,
        state: "DRAFT",
        version: 0,
        changeNote: sent.changeNote,
      })
      state.versions[key] = [made, ...(kept ?? [])]
      return json(shown(key, made), 201)
    }
    const at = kept!.findIndex(({ revision }) => revision.id === revisionId)
    const found = kept![at]!
    if (sent.expectedVersion !== found.revision.version)
      return json({ code: "CONFLICT", detail: `Bản này vừa được đổi ở ${url.pathname}.` }, 409)
    found.revision.version += 1
    if (method === "PUT") Object.assign(found, { content: sent.content })
    if (verb === "publish") found.revision.state = "PUBLISHED"
    if (verb !== "discard") return json(shown(key, found))
    kept!.splice(at, 1)
    return json(shown(key, kept![0] ?? { ...found, revision: { ...found.revision, state: "DISCARDED" } }))
  }

  const lineups = ({ url, body }: ApiRequest, id?: string) => {
    if (id) {
      const { hidden, reason } = body as { hidden: boolean; reason?: string }
      const found = state.lineups.find((entry) => entry.id === id)!
      Object.assign(found, {
        status: hidden ? "HIDDEN" : "VISIBLE",
        hiddenReason: reason ?? null,
        version: found.version + 1,
      })
      return json(found)
    }
    const [at, size] = [Number(url.searchParams.get("page")), Number(url.searchParams.get("size"))]
    const asked = url.searchParams.get("status")
    const found = state.lineups.filter((entry) => !asked || entry.status === asked)
    return page(found.slice(at * size, (at + 1) * size), { page: at, size, totalElements: found.length })
  }

  const backend = fakeBackend(
    (request) => sessionRoutes({ capabilities: state.capabilities })(request),
    (request) => state.refuse?.(request),
    answer,
  )
  const intersections = intersectionHarness()
  const dom = withDom({
    url: "http://localhost/game-modes",
    globals: ({ window }) => {
      window.HTMLElement.prototype.scrollIntoView = () => {}
      window.HTMLElement.prototype.scrollTo = () => {}
      window.HTMLElement.prototype.hasPointerCapture = () => false
      window.URL.createObjectURL = () => "blob:picked"
      return {
        fetch: backend.fetch,
        ResizeObserver: QuietResizeObserver,
        IntersectionObserver: intersections.Observer,
        URL: Object.assign(URL, { createObjectURL: () => "blob:picked" }),
      }
    },
  })
  before(signIn)
  beforeEach(() => {
    state = fresh()
    backend.requests.length = 0
  })

  return {
    intersections,
    /** What the backend holds, to set up before a page opens and to read after. */
    get state() {
      return state
    },
    /** The newest version the backend holds of a mode, its guide or its map. */
    newest: <C = ModeContent,>(key: string) => state.versions[key]![0] as Version<C>,
    /** Everything sent to change something, in order. */
    writes: () =>
      backend.requests
        .filter(({ method, pathname }) => method !== "GET" && pathname.startsWith("/admin/game-modes"))
        .map(({ method, pathname, body }) => ({
          call: `${method} ${pathname.slice("/admin/game-modes".length)}`,
          body,
        })),
    /** Opens an address of the game modes; what it returns reads the address and goes to another one. */
    async open(address = "/game-modes", { phone = false } = {}) {
      answerMediaQueries(dom.window, (query) => (/max-width/.test(query) ? phone : !phone))
      // Rows stand under each other, which is what a row moved by keys needs to know.
      dom.window.HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
        const at = [...document.querySelectorAll(".gml-row")].indexOf(this)
        return at < 0 ? new dom.window.DOMRect(0, 0, phone ? 390 : 0, 0) : new dom.window.DOMRect(0, at * 40, 300, 40)
      }
      const { verifySession } = await import("../../src/app/auth/session")
      await verifySession()
      const { createMemoryRouter, RouterProvider } = await import("react-router")
      const { GameModesPage } = await import("../../src/features/game-modes/game-modes-page")
      const { AutoChessGuidePage } = await import("../../src/features/game-modes/auto-chess/guide-page")
      const { BattleMapPage } = await import("../../src/features/game-modes/map/map-page")
      const { Toaster } = await import("@aov/ui/components/sonner")
      const route = (path: string, element: ReactNode) => ({ path, element })
      const router = createMemoryRouter(
        [
          route("/", <p>Trang khác</p>),
          route("/game-modes/:modeId?", <GameModesPage />),
          route("/game-modes/:modeId/auto-chess", <AutoChessGuidePage />),
          route("/game-modes/:modeId/map", <BattleMapPage />),
        ],
        { initialEntries: [address] },
      )
      await render(
        <>
          <RouterProvider router={router} />
          <Toaster />
        </>,
      )
      await flush()
      return {
        address: () => router.state.location.pathname + router.state.location.search,
        go: async (to: string) => {
          await act(async () => void router.navigate(to))
          await flush()
        },
      }
    },
  }
}
