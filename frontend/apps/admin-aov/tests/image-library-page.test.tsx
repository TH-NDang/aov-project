import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { act } from "react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { answerMediaQueries, button, click, flush, QuietResizeObserver, render, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const NAMES: Record<string, string> = { sword: "Kiếm", boots: "Giày", shield: "Khiên", bow: "Cung" }
const IDS = Object.keys(NAMES)
type Source = { type: string; label: string; ownerName: string | null }
let sources: Record<string, Source[]>
const image = (id: string) => ({
  id,
  semanticType: "ITEM_ICON",
  state: "ACTIVE",
  version: 1,
  currentVersionId: `${id}-v`,
  currentUrl: `/${id}.png`,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  sources: sources[id] ?? [],
  usage: {
    state: "SHOWN",
    current: 1,
    draft: 0,
    historical: 0,
    stored: 0,
    competition: 0,
    place: {
      ownerDomain: "WAREHOUSE",
      ownerType: "ITEM",
      ownerId: id,
      revisionId: null,
      propertyRole: "ICON",
      scope: "CURRENT",
      shown: true,
      ownerName: NAMES[id],
      partName: null,
    },
  },
})
const lacks = (id: string) => !sources[id]?.some((source) => source.ownerName)
const garena: Source = { type: "OFFICIAL", label: "Trang chủ", ownerName: "Garena" }

/** Images another editor changed meanwhile, so the server leaves them alone. */
let changedElsewhere: string[]
const answer = ({ pathname, url, body }: ApiRequest) => {
  if (pathname === "/admin/media/asset-counts")
    return json({ types: { ITEM_ICON: { total: IDS.length, needsCredit: IDS.filter(lacks).length } } })
  if (pathname === "/admin/media/recorded-sources") return json([{ ...garena, images: 9 }])
  if (pathname === "/admin/media/usage-totals") return json({ states: {}, competitionChecked: true })
  if (pathname === "/admin/media/assets")
    return page(IDS.filter((id) => url.searchParams.get("needsCredit") !== "true" || lacks(id)).map(image))
  if (pathname === "/admin/media/credits") {
    const { images, source } = body as { images: { assetId: string }[]; source: Source }
    const saved = images.map(({ assetId }) => assetId).filter((id) => !changedElsewhere.includes(id))
    for (const id of saved) sources[id] = [source]
    return json({ saved, changed: changedElsewhere })
  }
  if (pathname.startsWith("/admin/media/assets/")) {
    const id = pathname.split("/")[4]!
    if (pathname.endsWith("/usages")) return json({ counts: { current: 0, draft: 0, historical: 0 }, items: [] })
    return json({ ...image(id), versions: [], provenance: [] })
  }
}
const backend = fakeBackend(sessionRoutes({ capabilities: ["media:write"] }), answer)
withDom({
  url: "http://localhost/files",
  globals: (window) => {
    answerMediaQueries(window, () => true)
    window.HTMLElement.prototype.scrollIntoView = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
beforeEach(() => {
  sources = {}
  changedElsewhere = []
  backend.requests.length = 0
})
before(signIn)

async function open(address = "/files") {
  const { ImageLibraryPage } = await import("../src/features/media/pages/image-library-page")
  const router = createMemoryRouter([{ path: "/files", element: <ImageLibraryPage /> }], {
    initialEntries: [address],
  })
  await render(<RouterProvider router={router} />)
  await waitFor(() => document.querySelector(".img-grid"), "The images are listed")
  await flush()
  return router
}
const tiles = () => [...document.querySelectorAll(".img-caption")].map((node) => node.textContent)
const tick = (name: string) => document.querySelector<HTMLInputElement>(`input[aria-label="Chọn ${name}"]`)!
const used = () => document.querySelector<HTMLInputElement>('.crf input[type="radio"]')
const credits = () =>
  backend.requests
    .filter(({ pathname }) => pathname === "/admin/media/credits")
    .map(({ body }) => body as { images: { assetId: string; versionId: string }[]; source: Source })
const asked = (router: Awaited<ReturnType<typeof open>>) =>
  new URLSearchParams(router.state.location.search).get("asset")

test("the page opens on the images without a source, beside the first of them", async () => {
  sources.sword = [garena]
  const router = await open()

  assert.deepEqual(tiles(), ["Giày", "Khiên", "Cung"])
  assert.equal(asked(router), "boots")
})

test("once every image has a source the page opens on all of them", async () => {
  for (const id of IDS) sources[id] = [garena]
  await open()

  await waitFor(() => tiles().length === IDS.length)
})

test("one press gives every image of the filter the source chosen for them", async () => {
  await open()

  await click(document.querySelector(".iml-all input"), "choose all")
  await click(await waitFor(used), "the source used before")
  await click(button("Ghi nguồn 4 ảnh"))
  await waitFor(() => credits().length === 1)

  assert.deepEqual(credits()[0], {
    images: IDS.map((id) => ({ assetId: id, versionId: `${id}-v` })),
    source: garena,
  })
})

test("after an image got its source the next one is open with the same source chosen", async () => {
  const router = await open()

  await click(await waitFor(used), "the source used before")
  await click(button("Ghi nguồn"))
  await waitFor(() => asked(router) === "boots")

  await waitFor(() => !tiles().includes("Kiếm") || null)
  assert.equal((await waitFor(used)).checked, true)
})

test("Shift takes every image since the last one chosen", async () => {
  await open()

  await click(tick("Kiếm"))
  await act(async () => {
    tick("Khiên").dispatchEvent(new window.MouseEvent("click", { bubbles: true, shiftKey: true }))
  })

  assert.ok(button("Ghi nguồn 3 ảnh"))
})

test("an image changed by someone else stays chosen while the others are done", async () => {
  await open()
  changedElsewhere = ["boots"]

  await click(tick("Kiếm"))
  await click(tick("Giày"))
  await click(await waitFor(used), "the source used before")
  await click(button("Ghi nguồn 2 ảnh"))

  await waitFor(() => button("Ghi nguồn 1 ảnh"))
  assert.equal(tick("Giày").checked, true)
})

test("another filter lets go of what was chosen", async () => {
  await open()

  await click(tick("Kiếm"))
  await click(button("Tất cả"))
  await waitFor(() => document.querySelector(".crp") === null || null)

  assert.equal(tick("Kiếm").checked, false)
})

test("more images than one request takes leave in several", async () => {
  const { creditImages } = await import("../src/features/media/api/image-library-api")
  const many = Array.from({ length: 450 }, (_, at) => ({ assetId: `i${at}`, versionId: "v" }))

  const { saved } = await creditImages(many, garena)

  assert.deepEqual(
    credits().map(({ images }) => images.length),
    [200, 200, 50],
  )
  assert.equal(saved.length, 450)
})
