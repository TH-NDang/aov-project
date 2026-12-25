import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { act } from "react"
import { catalogOverview } from "./fixtures/catalog-overview"
import { button, click, flush, QuietResizeObserver, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const NAMES: Record<string, string> = { bride: "Cô dâu", white: "Bạch Kiemono", dart: "Phi tiêu" }
const version = (id: string, state: string) => ({
  id,
  heroId: "airi",
  rulesetId: "rules",
  state,
  version: 1,
  revisionNo: 1,
  publishedAt: state === "PUBLISHED" ? "2026-12-01T00:00:00Z" : null,
  sections: {},
})
const release = (skinKey: string | null) => ({
  heroId: "airi",
  skinKey,
  releasedOn: "2018-04-01",
  datePrecision: "MONTH",
  sources: [],
  reviewedAt: null as string | null,
  version: 3,
  updatedAt: "2026-12-10T00:00:00Z",
})

let releases: ReturnType<typeof release>[]
const answer = ({ method, pathname, body }: ApiRequest) => {
  if (pathname === "/admin/publication-overview") return json(catalogOverview)
  if (pathname === "/admin/skins")
    return json({
      skins: Object.entries(NAMES).map(([skinKey, name]) => ({
        heroId: "airi",
        skinKey,
        names: [{ locale: "vi-VN", name }],
      })),
      badges: [],
    })
  if (pathname === "/admin/heroes/publish-readiness")
    return json([
      {
        id: "airi",
        code: "airi",
        names: [{ locale: "vi-VN", name: "Airi" }],
        headUrl: null,
        revisions: [version("airi-1", "PUBLISHED")],
        drafts: [],
        holderId: null,
        formKey: null,
        formIds: [],
      },
    ])
  if (pathname === "/admin/hero-releases") return json({ region: "VN", items: releases })
  const own = /^\/admin\/heroes\/airi\/releases\/(?:hero|skins\/(\w+))(\/review)?$/.exec(pathname)
  if (own) {
    const key = own[1] ?? null
    const old = releases.find((item) => item.skinKey === key)
    const { reviewed, ...sent } = body as { reviewed: boolean }
    const saved = { ...(old ?? release(key)), ...sent, reviewedAt: reviewed ? "2026-12-22T00:00:00Z" : null }
    releases = [...releases.filter((item) => item !== old), saved]
    return json(saved)
  }
  if (pathname === "/admin/heroes/airi/revisions") return json([version("airi-1", "PUBLISHED")])
  if (pathname.startsWith("/admin/heroes/airi/revisions/"))
    return json({
      revision: version("airi-1", "PUBLISHED"),
      content: {
        skins: {
          sources: [],
          skins: Object.entries(NAMES).map(([skinKey, name]) => ({
            skinKey,
            rarityCode: null,
            translations: [{ locale: "vi-VN", name, description: null, acquisitionNote: null }],
          })),
        },
      },
    })
  if (method !== "GET" && pathname.startsWith("/admin/heroes/airi/drafts"))
    return json(version("draft", pathname.endsWith("/publish") ? "PUBLISHED" : "DRAFT"))
}
const backend = fakeBackend(sessionRoutes({ capabilities: ["hero:write", "hero:publish"] }), answer)
withDom({
  url: "http://localhost/skins",
  globals: ({ window }) => {
    window.HTMLElement.prototype.scrollIntoView = () => {}
    window.HTMLElement.prototype.scrollTo = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)
beforeEach(() => {
  releases = [release(null), release("bride")]
  backend.requests.length = 0
})

const cells = (kind: "date" | "english") => [
  ...document.querySelectorAll<HTMLInputElement>(`input[data-cell="${kind}"]`),
]
const labels = (kind: "date" | "english") => cells(kind).map((cell) => cell.getAttribute("aria-label"))
const writes = () =>
  backend.requests
    .filter(({ method, pathname }) => method !== "GET" && !pathname.startsWith("/auth/"))
    .map(({ method, pathname }) => `${method} ${pathname.replace("/admin/heroes/airi", "")}`)
const press = (box: HTMLElement, key: string) =>
  act(async () => {
    box.focus()
    box.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }))
  })

async function open(address = "/skins") {
  const { createMemoryRouter, RouterProvider } = await import("react-router")
  const { SkinsPage } = await import("../src/features/skins/skins-page")
  const router = createMemoryRouter([{ path: "/skins", element: <SkinsPage /> }], { initialEntries: [address] })
  await render(<RouterProvider router={router} />)
  await waitFor(() => document.querySelector("h2"), "The heroes are listed")
  await flush()
}

test("the page opens on what has no release date yet", async () => {
  await open()

  assert.deepEqual(labels("date"), ["Ngày ra mắt của Bạch Kiemono", "Ngày ra mắt của Phi tiêu"])
})

test("Enter goes down the column being typed, also from the box of the source", async () => {
  await open()
  await type(cells("date")[0]!, "4/2018")
  const source = document.querySelector<HTMLInputElement>('input[type="url"]')!

  await press(source, "Enter")
  assert.equal(document.activeElement, cells("date")[1])

  await press(cells("english")[0]!, "Enter")
  assert.equal(document.activeElement, cells("english")[1])
})

test("dates are recorded at once and the names of a hero become one version", async () => {
  await open()
  await type(cells("date")[0]!, "8/4/2018")
  await type(cells("english")[0]!, "White Kimono")
  await type(cells("english")[1]!, "Dart")

  await click(button("Lưu 3 ô"))

  await waitFor(() => cells("date").length === 1, "The dated skin leaves the list")
  assert.deepEqual(writes(), [
    "PUT /releases/skins/white",
    "POST /drafts",
    "PUT /drafts/draft/skins",
    "POST /drafts/draft/publish",
  ])
})

test("a cell that cannot be read stays typed and is not sent", async () => {
  await open()
  await type(cells("date")[0]!, "31/2/2018")
  await type(cells("date")[1]!, "2018")

  await click(button("Lưu 1 ô"))

  await waitFor(() => cells("date").length === 1)
  assert.equal(cells("date")[0]!.value, "31/2/2018")
  assert.deepEqual(writes(), ["PUT /releases/skins/dart"])
})

test("every waiting date of a hero is approved in one go", async () => {
  await open("/skins?show=wait")

  await click(button("Duyệt cả 2 ngày"))
  await waitFor(() => writes().length === 2)
  await flush()

  assert.deepEqual(writes(), ["PUT /releases/hero/review", "PUT /releases/skins/bride/review"])
  assert.match(document.body.textContent!, /Hết ngày chờ duyệt/)
})
