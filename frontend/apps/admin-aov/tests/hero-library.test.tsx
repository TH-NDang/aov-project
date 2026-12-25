import assert from "node:assert/strict"
import { test } from "node:test"
import "fake-indexeddb/auto"
import { act } from "react"
import { button, click, flush, type, waitFor } from "./fixtures/dom"
import { heroPageTests } from "./fixtures/hero-page"

const heroes = heroPageTests()

const list = () => document.querySelector<HTMLElement>('[aria-label="Danh sách tướng"]')!
const rows = () => [...list().querySelectorAll<HTMLElement>("[data-hero]")]
const names = () => rows().map((row) => row.querySelector(".type-label")!.textContent)
const notes = () => rows().map((row) => row.querySelector(".type-meta")!.textContent)
const open = () => list().querySelector("[aria-current=page] .type-label")?.textContent
const heading = () => document.querySelector("header[data-revision] h2")?.textContent
const ready = () => waitFor(() => rows().length > 0, "The heroes are listed")
const press = async (key: string) => {
  await act(async () =>
    document.activeElement!.dispatchEvent(
      new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    ),
  )
  await flush()
}

test("a wide page opens the first hero beside the list", async () => {
  const page = await heroes.open()

  await waitFor(() => heading() === "airi", "The first hero is open")
  assert.deepEqual(names(), ["airi", "tulen", "zuka"])
  assert.equal(open(), "airi")
  assert.match(page.at(), /^\/hero\/airi/)
})

test("a phone shows the list first and opens no hero by itself", async () => {
  const page = await heroes.open("/hero", { phone: true })
  await ready()
  await flush()

  assert.equal(page.at(), "/hero")
  assert.equal(heading(), undefined)
})

test("another hero opens on the part being read, with the list as it was narrowed", async () => {
  const page = await heroes.open("/hero/airi?view=history&q=u")
  await ready()

  await click(rows().find((row) => row.dataset.hero === "zuka"))

  await waitFor(() => heading() === "zuka", "The other hero opens")
  assert.deepEqual([page.param("view"), page.param("q")], ["history", "u"])
  assert.equal(open(), "zuka")
})

test("the groups narrow the list, and each row says why it is there", async () => {
  await heroes.openHero("airi")
  await ready()

  await click(button("Patch này", list()), "the patch's heroes")
  assert.deepEqual([names(), notes()], [["zuka"], ["Tăng sức mạnh"]])

  await click(button("Đang sửa", list()), "the heroes being edited")
  assert.deepEqual([names(), notes()], [["tulen"], ["Sẵn sàng xuất bản"]])
})

test("a hero edited on this device joins those being edited at once", async () => {
  await heroes.openHero("airi", "?list=editing")
  await waitFor(() => names().join() === "tulen", "Only the draft is listed")

  await click(document.querySelector('button[aria-label="Chỉnh sửa Thông tin"]'), "the pencil")
  const name = [...document.querySelectorAll("label")].find((label) => label.textContent?.startsWith("Tên tướng"))!
  await type((name.control ?? name.querySelector("input")) as HTMLInputElement, "Airi mới")

  await waitFor(() => names().join() === "airi,tulen", "The edited hero is listed")
  assert.deepEqual(notes(), ["Chưa lưu lên máy chủ", "Sẵn sàng xuất bản"])
})

test("typing finds heroes by name and keeps the search in the address", async () => {
  const page = await heroes.openHero("airi")
  await ready()

  await type(document.querySelector<HTMLInputElement>('input[aria-label="Tìm tướng"]')!, "zu")

  assert.deepEqual(names(), ["zuka"])
  await waitFor(() => page.param("q") === "zu", "The address follows")
  assert.equal(heading(), "airi")
})

test("the filters narrow by role and by warnings, and say how many are set", async () => {
  const page = await heroes.openHero("airi")
  await ready()

  await click(button("Lọc tướng"), "the filters")
  await click(button("Pháp sư"), "a role")
  assert.deepEqual(names(), ["tulen"])
  assert.equal(page.param("role"), "MAGE")
  assert.ok(button("Lọc tướng, đang chọn 1"))

  await click(button("Xóa bộ lọc"), "clear")
  await click(document.querySelector('[aria-label="Bộ lọc tướng"] [role=checkbox]'), "the warnings")
  await waitFor(() => names().join() === "tulen", "Only the hero with a warning is listed")
})

test("the arrow keys walk from hero to hero", async () => {
  await heroes.openHero("airi")
  await ready()
  rows()[0]!.focus()

  await press("ArrowDown")

  await waitFor(() => heading() === "tulen", "The next hero opens")
  assert.equal((document.activeElement as HTMLElement).dataset.hero, "tulen")
})

test("an old link that names the hero beside the filters opens its page", async () => {
  const page = await heroes.open("/hero?hero=zuka&revision=zuka-1&tab=skills&season=s4")

  await waitFor(() => heading() === "zuka", "The hero opens")
  assert.match(page.at(), /^\/hero\/zuka\?/)
  assert.deepEqual([page.param("revision"), page.param("tab"), page.param("season")], ["zuka-1", "skills", null])
})

test("the way back from a hero keeps the list narrowed", async () => {
  await heroes.openHero("zuka", "?list=patch&q=zu&tab=skills")

  assert.equal(document.querySelector("[data-way-back]")!.getAttribute("href"), "/hero?list=patch&q=zu")
})
