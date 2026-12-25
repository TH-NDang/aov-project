import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { act } from "react"
import type { CoverageEntry, TranslationArea } from "../src/features/translations/translation-model"
import { catalogOverview } from "./fixtures/catalog-overview"
import { button, choose, click, flush, QuietResizeObserver, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const entry = (
  area: TranslationArea,
  ownerId: string,
  partKey: string | null,
  fields: Record<string, string>,
): CoverageEntry => ({
  area,
  ownerId,
  ownerCode: ownerId,
  partKey,
  name: Object.values(fields)[0]!,
  revisionId: `${ownerId}-1`,
  fields: Object.entries(fields).map(([key, source]) => ({ key, source, written: ["vi-VN"], copied: [] })),
})
const skin = (key: string, name: string, translations: object[] = []) => ({
  skinKey: key,
  translations: [{ locale: "vi-VN", name, description: null, acquisitionNote: null }, ...translations],
})
const version = (id: string, state: string, at: string | null) => ({
  id,
  heroId: "airi",
  rulesetId: "rules",
  state,
  version: 1,
  revisionNo: 1,
  publishedAt: at,
  sections: {},
})

let versions: ReturnType<typeof version>[]
const answer = ({ method, pathname }: ApiRequest) => {
  if (pathname === "/admin/publication-overview") return json(catalogOverview)
  if (pathname === "/admin/translation-coverage")
    return json({
      locales: ["vi-VN"],
      entries: [
        entry("HERO_SKIN", "airi", "white", { name: "Bạch Kiemono" }),
        entry("HERO_SKIN", "airi", "bride", { name: "Cô dâu" }),
        entry("HERO_SKIN", "nakroth", "biker", { name: "Quái xế" }),
        entry("HERO_SKILL", "airi", "dart", { name: "Phi tiêu", description: "Ném phi tiêu" }),
        entry("HERO_PROFILE", "airi", null, { name: "Airi" }),
        entry("HERO_PROFILE", "nakroth", null, { name: "Nakroth" }),
      ],
    })
  if (pathname === "/admin/reference-catalog") return page([])
  if (pathname === "/admin/reference-settings")
    return json({
      version: 1,
      settings: { schemaVersion: 1, autoRecognize: true, fallbackLocale: "vi-VN", entities: [] },
    })
  if (pathname === "/admin/heroes/airi/revisions") return json(versions)
  if (pathname.startsWith("/admin/heroes/airi/revisions/"))
    return json({
      revision: versions.find(({ id }) => pathname.endsWith(id)),
      content: { skins: { skins: [skin("white", "Bạch Kiemono"), skin("bride", "Cô dâu")] } },
    })
  if (method !== "GET" && pathname.startsWith("/admin/heroes/airi/drafts")) {
    if (pathname.endsWith("/drafts")) return json(version("draft", "DRAFT", null), 201)
    return json(version("draft", pathname.endsWith("/publish") ? "PUBLISHED" : "DRAFT", null))
  }
}
const backend = fakeBackend(sessionRoutes({ capabilities: ["hero:write", "hero:publish"] }), answer)
withDom({
  url: "http://localhost/translations",
  globals: ({ window }) => {
    window.HTMLElement.prototype.scrollIntoView = () => {}
    window.HTMLElement.prototype.scrollTo = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)
beforeEach(() => {
  versions = [version("airi-1", "PUBLISHED", "2026-12-01T00:00:00Z")]
  backend.requests.length = 0
})

const boxes = () => [...document.querySelectorAll<HTMLInputElement>("input[data-translate]")]
const labels = () => boxes().map((box) => box.getAttribute("aria-label"))
const status = () => document.querySelector('[aria-label="Bản dịch chưa lưu"] [role="status"]')?.textContent
const writes = () =>
  backend.requests
    .filter(({ method, pathname }) => method !== "GET" && !pathname.startsWith("/auth/"))
    .map(({ method, pathname }) => `${method} ${pathname}`)
const press = (box: HTMLElement, key: string) =>
  act(async () => {
    box.focus()
    box.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }))
  })

async function open(address = "/translations") {
  const { createMemoryRouter, RouterProvider } = await import("react-router")
  const { TranslationsPage } = await import("../src/features/translations/translations-page")
  const router = createMemoryRouter([{ path: "/translations", element: <TranslationsPage /> }], {
    initialEntries: [address],
  })
  await render(<RouterProvider router={router} />)
  await waitFor(() => document.querySelector("[data-translate]"), "The texts to translate are listed")
  await flush()
}

test("the page lists what one part still lacks, a box beside each text", async () => {
  await open("/translations?area=HERO_SKIN")

  assert.equal(boxes().length, 3)
  assert.match(labels()[0]!, /Bạch Kiemono/)
})

test("Enter goes on to the next box", async () => {
  await open("/translations?area=HERO_SKIN")

  await press(boxes()[0]!, "Enter")

  assert.equal(document.activeElement, boxes()[1])
})

test("the names of one hero become one version, and its rows leave the list", async () => {
  await open("/translations?area=HERO_SKIN")
  await type(boxes()[0]!, "White Kimono")
  await type(boxes()[1]!, "Bride")
  assert.equal(status(), "2 bản dịch chưa lưu")

  await click(button("Đăng 2 bản dịch"))

  await waitFor(() => boxes().length === 1)
  assert.deepEqual(
    writes().map((write) => write.split("/drafts")[1]),
    ["", "/draft/skins", "/draft/publish"],
  )
  assert.equal(status(), undefined)
})

test("saved from the keyboard, the page goes on from the first box left", async () => {
  await open("/translations?area=HERO_SKIN")
  await type(boxes()[0]!, "White Kimono")

  await act(async () => {
    boxes()[0]!.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true }),
    )
  })

  await waitFor(() => boxes().length === 2 && !boxes()[0]!.disabled)
  assert.equal(document.activeElement, boxes()[0])
})

test("a draft someone has open takes the names and is not published from here", async () => {
  versions.push(version("airi-2", "DRAFT", null))
  await open("/translations?area=HERO_SKIN")
  await type(boxes()[0]!, "White Kimono")

  await click(button("Đăng 1 bản dịch"))

  await waitFor(() => boxes().length === 2)
  assert.deepEqual(writes(), ["PUT /admin/heroes/airi/drafts/airi-2/skins"])
})

test("a save that fails keeps what was typed", async () => {
  versions = []
  await open("/translations?area=HERO_SKIN")
  await type(boxes()[0]!, "White Kimono")

  await click(button("Đăng 1 bản dịch"))

  await waitFor(() => button("Đăng 1 bản dịch") && !button("Đang lưu"))
  assert.equal(boxes()[0]!.value, "White Kimono")
})

test("a skill with only its name waits for the description", async () => {
  await open("/translations?area=HERO_SKILL")

  await type(boxes()[0]!, "Shuriken")

  assert.match(document.body.textContent!, /1 chưa đủ để lưu/)
  assert.equal(button("Đăng")!.disabled, true)
})

test("a name alike in every language is taken over with one press", async () => {
  await open("/translations?area=HERO_PROFILE&q=nakroth")

  await click(button("Chép bản gốc"))

  assert.equal(boxes()[0]!.value, "Nakroth")
})

test("what is typed for one language stays while another one is looked at", async () => {
  await open("/translations?area=HERO_SKIN")
  await type(boxes()[0]!, "White Kimono")
  const language = document.querySelector<HTMLSelectElement>('select[aria-label="Dịch sang"]')!

  await choose(language, "th-TH")
  assert.equal(boxes()[0]!.value, "")

  await choose(language, "en-US")
  assert.equal(boxes()[0]!.value, "White Kimono")
})

const choosing = (file: object) =>
  act(async () => {
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Tệp bản dịch"]')!
    const files = [new File([JSON.stringify(file)], "ban-dich.json", { type: "application/json" })]
    Object.defineProperty(input, "files", { configurable: true, value: files })
    input.dispatchEvent(new window.Event("change", { bubbles: true }))
  })

test("a file fills the boxes of its language and is saved like typed text", async () => {
  await open("/translations?area=HERO_SKIN")

  await choosing({
    locale: "th-TH",
    entries: [
      {
        area: "HERO_SKIN",
        code: "airi",
        part: "white",
        texts: { name: { source: "Bạch Kiemono", text: "กิโมโนขาว" } },
      },
      { area: "HERO_SKIN", code: "airi", part: "bride", texts: { name: { source: "Cô dâu cũ", text: "เจ้าสาว" } } },
    ],
  })

  await waitFor(() => status() === "1 bản dịch chưa lưu")
  assert.equal(document.querySelector<HTMLSelectElement>('select[aria-label="Dịch sang"]')!.value, "th-TH")
  assert.deepEqual(
    boxes().map(({ value }) => value),
    ["กิโมโนขาว", "", ""],
  )
})
