import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { act } from "react"
import type { EntityReference, RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import {
  answerConfirm,
  answerMediaQueries,
  button,
  click,
  flush,
  QuietResizeObserver,
  render,
  type,
  waitFor,
  withDom,
} from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const entity = (
  kind: EntityReference["kind"],
  id: string,
  name: string,
  change: Partial<EntityReference["translations"][number]> = {},
): EntityReference => ({
  kind,
  id,
  translations: [{ locale: "vi-VN", name, aliases: [], description: "Mô tả", ...change }],
})
const heroes = [entity("hero", "airi", "Airi"), entity("hero", "nakroth", "Nakroth")]

let stored: { version: number; settings: RichTextSettings }
let conflict: (() => void) | undefined
const answer = ({ method, pathname, body }: ApiRequest) => {
  if (pathname === "/admin/reference-catalog") return page(heroes)
  if (pathname !== "/admin/reference-settings") return undefined
  if (method === "PUT") {
    const sent = body as { expectedVersion: number; settings: RichTextSettings }
    conflict?.()
    conflict = undefined
    if (sent.expectedVersion !== stored.version) return json({ code: "CONFLICT" }, 409)
    stored = { version: stored.version + 1, settings: sent.settings }
  }
  return json(stored)
}
const backend = fakeBackend(sessionRoutes({ capabilities: ["hero:write", "hero:publish"] }), answer)
const dom = withDom({
  url: "http://localhost/terminology",
  globals: ({ window }) => {
    window.HTMLElement.prototype.scrollIntoView = () => {}
    window.HTMLElement.prototype.scrollTo = () => {}
    return { fetch: backend.fetch, ResizeObserver: QuietResizeObserver }
  },
})
before(signIn)
beforeEach(() => {
  conflict = undefined
  stored = {
    version: 3,
    settings: {
      schemaVersion: 1,
      autoRecognize: true,
      fallbackLocale: "vi-VN",
      entities: [entity("term", "armor", "Giáp"), entity("term", "stun", "Choáng")],
    },
  }
})

const heading = () => document.querySelector("h1.etp-name")?.textContent
const listed = () => [...document.querySelectorAll<HTMLElement>("[data-entry]")].map((row) => row.dataset.entry)
const row = (key: string) => document.querySelector(`[data-entry="${key}"]`)
const field = (label: string) => {
  const own = [...document.querySelectorAll("label")].find((node) => node.textContent?.trim() === label)
  return own!.control as HTMLInputElement
}
const savedNames = () => stored.settings.entities.map(({ translations }) => translations[0]!.name)
const savedEntity = (id: string) => stored.settings.entities.find((candidate) => candidate.id === id)
/** Opens a menu the way a keyboard does, which is what a test without a pointer can do. */
async function openMenu(label: string) {
  const trigger = button(label)!
  await act(async () => {
    trigger.focus()
    trigger.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  })
}
const choose = (label: string) =>
  click(
    [...document.querySelectorAll('[role="menuitem"]')].find((item) => item.textContent?.trim() === label),
    label,
  )

async function open(address = "/terminology") {
  answerMediaQueries(dom.window, (query) => !/max-width/.test(query))
  const { createMemoryRouter, RouterProvider } = await import("react-router")
  const { TerminologyPage } = await import("../src/features/terminology/terminology-page")
  const router = createMemoryRouter([{ path: "/terminology", element: <TerminologyPage /> }], {
    initialEntries: [address],
  })
  await render(<RouterProvider router={router} />)
  await waitFor(() => listed().length, "The terms are listed")
  await flush()
}

test("the page opens the first term beside the list", async () => {
  await open()

  assert.equal(heading(), "Choáng")
  assert.deepEqual(listed(), ["term:stun", "term:armor"])
})

test("the names of heroes and items come from one compact list, not from their full catalogs", async () => {
  backend.requests.length = 0
  await open()

  const asked = backend.requests.filter(({ service }) => service === "wiki").map(({ pathname }) => pathname)
  assert.equal(asked.filter((pathname) => pathname === "/admin/reference-catalog").length, 1)
  assert.deepEqual(
    asked.filter((pathname) => /^\/admin\/(heroes|items|enchantments|arcana|spells)/.test(pathname)),
    [],
  )
})

test("a link from a description names a term by its id alone", async () => {
  await open("/terminology?term=armor")

  assert.equal(heading(), "Giáp")
})

test("a term is rewritten where it stands and saved alone", async () => {
  await open("/terminology?entry=term:armor")

  await click(button("Sửa tiếng việt"))
  await type(field("Tên"), "Giáp vật lý")
  assert.ok(row("term:armor")?.querySelector('[aria-label="Chưa lưu"]'))
  await click(button("Đăng"))

  await waitFor(() => stored.version === 4)
  assert.deepEqual(savedNames(), ["Giáp vật lý", "Choáng"])
  await waitFor(() => !button("Đăng"), "The bar leaves once everything is saved")
})

test("a new term asks for its name before it can be saved", async () => {
  await open()

  await openMenu("Tạo và thiết lập thuật ngữ")
  await choose("Tạo thuật ngữ")
  await type(field("Tên gọi khác"), "Chậm")
  await click(button("Đăng"))
  assert.equal(stored.version, 3)

  await type(field("Tên"), "Làm chậm")
  await click(button("Đăng"))

  await waitFor(() => stored.version === 4)
  assert.deepEqual(savedNames(), ["Giáp", "Choáng", "Làm chậm"])
  assert.equal(heading(), "Làm chậm")
})

test("a hero is found by a search and gets another name without a copy of its own text", async () => {
  await open("/terminology?q=airi")
  await click(row("hero:airi"))

  await click(button("Sửa tiếng việt"))
  await type(field("Tên gọi khác"), "Cô gái tóc trắng")
  await click(button("Đăng"))

  await waitFor(() => stored.version === 4)
  assert.deepEqual(savedEntity("airi")?.translations[0]?.aliases, ["Cô gái tóc trắng"])
})

test("a term is deleted after one question, and the page goes on to the next one", async () => {
  await open("/terminology?entry=term:stun")

  await openMenu("Thêm thao tác")
  await choose("Xóa thuật ngữ")
  await answerConfirm("Xóa")

  await waitFor(() => stored.version === 4)
  assert.deepEqual(savedNames(), ["Giáp"])
  await waitFor(() => heading() === "Giáp")
})

test("words typed while someone else saved stay, to be saved over what they changed", async () => {
  await open("/terminology?entry=term:armor")
  await click(button("Sửa tiếng việt"))
  await type(field("Tên"), "Giáp vật lý")
  conflict = () => {
    const [armor] = stored.settings.entities
    stored = { version: 9, settings: { ...stored.settings, entities: [armor!, entity("term", "stun", "Choáng váng")] } }
  }

  await click(button("Đăng"))
  await waitFor(() => row("term:stun")?.textContent?.includes("Choáng váng"))
  assert.equal(heading(), "Giáp vật lý")
  await click(button("Đăng"))

  await waitFor(() => stored.version === 10)
  assert.deepEqual(savedNames(), ["Giáp vật lý", "Choáng váng"])
})

test("undoing by hand leaves nothing to save", async () => {
  await open("/terminology?entry=term:armor")
  await click(button("Sửa tiếng việt"))
  await type(field("Tên"), "Giáp vật lý")
  assert.ok(button("Đăng"))

  await type(field("Tên"), "Giáp")

  assert.equal(button("Đăng"), undefined)
})
