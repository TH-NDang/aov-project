import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import type { PublicSlugs } from "../src/features/public-slugs/public-slug-api"
import { button, click, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, type ApiRequest } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

let slugs: PublicSlugs
const answer = (request: ApiRequest) => {
  const slug = (request.body as { slug: string }).slug
  if (slug === "airi") return json({ code: "HERO_SLUG_TAKEN", status: 409, context: { takenBy: "airi" } }, 409)
  const locale = request.pathname.split("/").at(-1)
  slugs = {
    entries: slugs.entries.map((row) =>
      row.locale !== locale
        ? row
        : {
            ...row,
            current: slug,
            retired: [
              ...row.retired.filter((old) => old.slug !== slug),
              ...(row.current ? [{ slug: row.current, retiredAt: "2026-11-29T00:00:00Z" }] : []),
            ],
          },
    ),
  }
  return json(slugs)
}

const backend = fakeBackend(sessionRoutes({ capabilities: ["hero:publish"] }), (request) => {
  if (request.pathname === "/admin/heroes/hero-1/slugs") return json(slugs)
  if (request.method === "PUT" && request.pathname.startsWith("/admin/heroes/hero-1/slugs/")) return answer(request)
  return undefined
})
withDom({ url: "http://localhost/heroes/hero-1", globals: () => ({ fetch: backend.fetch }) })

before(signIn)
beforeEach(() => {
  backend.requests.length = 0
  slugs = {
    entries: [
      {
        locale: "vi-VN",
        current: "ngo-khong",
        retired: [{ slug: "ton-ngo-khong", retiredAt: "2026-11-01T00:00:00Z" }],
      },
      { locale: "en-US", current: null, retired: [] },
    ],
  }
})

const field = (language: string) =>
  document.querySelector<HTMLInputElement>(`input[aria-label="Đường dẫn ${language}"]`)!
const puts = () => backend.requests.filter((request) => request.method === "PUT")
const links = () => [...document.querySelectorAll("a")].map((link) => link.getAttribute("href"))

test("each language shows its address on the Wiki and changes it at once", async () => {
  const { PublicSlugsPanel } = await import("../src/features/public-slugs/public-slugs-panel")
  const view = await render(<PublicSlugsPanel kind="hero" id="hero-1" />)
  await waitFor(() => field("Tiếng Việt"))
  assert.deepEqual(links(), ["http://localhost:5173/vi/tuong/ngo-khong"])
  assert.match(view.container.textContent ?? "", /Chưa có/)

  await type(field("English"), "wukong")
  await click(button("Lưu", field("English").form!))
  await waitFor(() => links().includes("http://localhost:5173/en/hero/wukong"))
  assert.deepEqual(
    puts().map((request) => [request.pathname, request.body]),
    [["/admin/heroes/hero-1/slugs/en-US", { slug: "wukong" }]],
  )
  assert.equal(field("English").value, "wukong")
})

test("a slug that breaks the rules or that another hero holds is refused next to the field", async () => {
  const { PublicSlugsPanel } = await import("../src/features/public-slugs/public-slugs-panel")
  await render(<PublicSlugsPanel kind="hero" id="hero-1" />)
  const vietnamese = await waitFor(() => field("Tiếng Việt"))

  await type(vietnamese, "Ngộ Không")
  assert.match(document.querySelector('[role="alert"]')?.textContent ?? "", /chữ thường/)
  assert.equal(button("Lưu", vietnamese.form!)?.disabled, true)

  await type(vietnamese, "airi")
  await click(button("Lưu", vietnamese.form!))
  await waitFor(() => document.querySelector('[role="alert"]')?.textContent === "Mục “airi” đang giữ đường dẫn này.")
  assert.equal(puts().length, 1)
})

test("an earlier slug can be chosen again, and the one it replaces becomes an earlier one", async () => {
  const { PublicSlugsPanel } = await import("../src/features/public-slugs/public-slugs-panel")
  await render(<PublicSlugsPanel kind="hero" id="hero-1" />)
  await waitFor(() => field("Tiếng Việt"))

  await click(button("ton-ngo-khong"))
  assert.equal(field("Tiếng Việt").value, "ton-ngo-khong")
  await click(button("Lưu", field("Tiếng Việt").form!))
  await waitFor(() => links().includes("http://localhost:5173/vi/tuong/ton-ngo-khong"))
  await waitFor(() => button("ngo-khong"), "The slug it replaced is an earlier one now")
})
