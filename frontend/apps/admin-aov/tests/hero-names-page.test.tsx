import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import type { EntityReference, RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import {
  heroNameRows,
  listedRows,
  withEdit,
  withHeroNames,
  type HeroNameEdits,
} from "../src/features/hero-names/hero-names-model"
import { button, click, flush, QuietResizeObserver, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const text = (locale: string, name: string, aliases: string[] = [], description = "") => ({
  locale,
  name,
  aliases,
  description,
})
const hero = (id: string, vietnamese: string, english = vietnamese): EntityReference => ({
  id,
  kind: "hero",
  translations: [text("vi-VN", vietnamese), text("en-US", english)],
})
const HEROES = [hero("wukong", "Ngộ Không", "Wukong"), hero("azzen-ka", "Azzen’Ka", "Azzen'Ka"), hero("kaine", "Kaine")]
const TERM: EntityReference = { id: "giap", kind: "term", translations: [text("vi-VN", "Giáp")] }
const SETTINGS: RichTextSettings = {
  schemaVersion: 1,
  autoRecognize: true,
  fallbackLocale: "vi-VN",
  entities: [
    TERM,
    { id: "wukong", kind: "hero", translations: [text("vi-VN", "Ngộ Không", [], "Khỉ"), text("zh-TW", "悟空")] },
    { id: "kaine", kind: "hero", translations: [text("vi-VN", "Kaine", ["Batman"])] },
  ],
}
const edited = (id: string, own: object) => new Map([[id, own]]) as HeroNameEdits
const translations = (settings: RichTextSettings, id: string) =>
  settings.entities.find((entity) => entity.kind === "hero" && entity.id === id)?.translations

test("each hero shows its names in every market, found by any of them", () => {
  const rows = heroNameRows([...HEROES, TERM], SETTINGS)
  assert.deepEqual(
    rows.map(({ name, english }) => [name, english]),
    [
      ["Azzen’Ka", null],
      ["Kaine", null],
      ["Ngộ Không", "Wukong"],
    ],
  )
  assert.deepEqual(rows[2]!.saved, { TW: "悟空", TH: "", ID: "", VI: "", EN: "" })
  assert.deepEqual(
    listedRows(rows, "batman", null).map(({ id }) => id),
    ["kaine"],
  )
  assert.deepEqual(
    listedRows(rows, "", "TW").map(({ id }) => id),
    ["azzen-ka", "kaine"],
  )
})

test("a box put back as it was is no edit", () => {
  const kaine = heroNameRows(HEROES, SETTINGS).find(({ id }) => id === "kaine")!
  const typed = withEdit(new Map(), kaine, "VI", "Batman, Dơi")
  assert.deepEqual(typed.get("kaine"), { VI: "Batman, Dơi" })
  assert.equal(withEdit(typed, kaine, "VI", " Batman ,").size, 0)
})

test("the names go into the settings and leave the rest of them alone", () => {
  const added = withHeroNames(SETTINGS, HEROES, edited("azzen-ka", { TW: " 阿茲卡 ", EN: "Azzen, azzen" }))
  assert.deepEqual(translations(added, "azzen-ka"), [text("zh-TW", "阿茲卡"), text("en-US", "Azzen'Ka", ["Azzen"])])
  assert.deepEqual(added.entities.slice(0, 3), SETTINGS.entities)

  // A cleared name leaves the entry's description, and an entry with nothing left goes.
  const cleared = withHeroNames(SETTINGS, HEROES, edited("wukong", { TW: "", VI: "" }))
  assert.deepEqual(translations(cleared, "wukong"), [text("vi-VN", "Ngộ Không", [], "Khỉ")])
  assert.equal(translations(withHeroNames(SETTINGS, HEROES, edited("kaine", { VI: "" })), "kaine"), undefined)
})

let saved: { expectedVersion: number; settings: RichTextSettings } | undefined
const answer = ({ method, pathname, body }: ApiRequest) => {
  if (pathname === "/admin/reference-catalog") return page(HEROES)
  if (pathname !== "/admin/reference-settings") return undefined
  if (method === "PUT") saved = body as typeof saved
  return json({ version: saved ? 8 : 7, settings: saved?.settings ?? SETTINGS })
}
const backend = fakeBackend(sessionRoutes({ capabilities: ["hero:write", "catalog:read"] }), answer)
withDom({
  url: "http://localhost/hero-names",
  globals: ({ window }) => {
    window.HTMLElement.prototype.scrollIntoView = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)
beforeEach(() => {
  saved = undefined
})

test("names typed on the page are saved together over the version the server has", async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router")
  const { HeroNamesPage } = await import("../src/features/hero-names/hero-names-page")
  const router = createMemoryRouter([{ path: "/hero-names", element: <HeroNamesPage /> }], {
    initialEntries: ["/hero-names"],
  })
  await render(<RouterProvider router={router} />)
  const box = (label: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
  await waitFor(() => box("Đài Loan: Kaine"), "The heroes are listed")
  await flush()
  assert.equal(box("Đài Loan: Ngộ Không").value, "悟空")

  await type(box("Đài Loan: Kaine"), "凱恩")
  await type(box("Đài Loan: Azzen’Ka"), "阿茲卡")
  await click(button("Lưu 2 tên"))
  await waitFor(() => saved, "The names are saved")

  assert.equal(saved!.expectedVersion, 7)
  assert.equal(translations(saved!.settings, "kaine")?.find(({ locale }) => locale === "zh-TW")?.name, "凱恩")
  assert.deepEqual(translations(saved!.settings, "kaine")?.[0]?.aliases, ["Batman"])
})
