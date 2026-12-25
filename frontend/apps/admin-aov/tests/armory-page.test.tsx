import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { ItemContent } from "@aov/ui/lib/warehouse-content"
import { arcana, armoryPageTests, enchantment, item, revision, spell } from "./fixtures/armory-page"
import { answerConfirm, button, choose, click, flush, type, waitFor } from "./fixtures/dom"

const armory = armoryPageTests()

const entries = () => [...document.querySelectorAll<HTMLElement>("[data-entry]")]
const listed = () => entries().map((link) => link.dataset.entry)
const linkOf = (id: string) => entries().find((link) => link.dataset.entry === id)
const heading = () => document.querySelector("h1.etp-name")?.textContent
const bar = () => document.querySelector<HTMLElement>('[aria-label="Thay đổi chưa xuất bản"]')
const labelled = <E extends HTMLElement>(label: string) => document.querySelector<E>(`[aria-label="${label}"]`)!
const text = () => document.querySelector(".etp-body")!.textContent!
const field = (label: string) => {
  const own = [...document.querySelectorAll("label")].find((node) => node.textContent?.trim().startsWith(label))!
  return (own.control ?? own.querySelector("input")) as HTMLInputElement
}
/** Changes the price of the open item, which is what most of these tests need changed. */
async function price(value: string) {
  await click(labelled("Sửa phân loại"), "the pencil of the facts")
  await type(field("Giá (vàng)"), value)
  await click(button("Xong"), "done")
}

test("a wide page opens the first entry beside the list", async () => {
  const page = await armory.open()

  assert.equal(page.param("item"), "bow")
  assert.equal(heading(), "Cung lớn")
})

test("a phone shows the list first and opens nothing by itself", async () => {
  const page = await armory.open("/items", { phone: true })

  assert.equal(page.param("item"), null)
  assert.equal(heading(), undefined)
})

test("items are filed by shop group, the finished ones first", async () => {
  await armory.open()

  assert.deepEqual(listed(), ["board", "bow", "sword", "shield"])
  assert.deepEqual(
    [...document.querySelectorAll(".arm-group h2")].map((title) => title.textContent),
    ["Công", "Thủ"],
  )
})

test("an address may name an entry by its code", async () => {
  await armory.open("/spells?item=smite")

  assert.equal(heading(), "Trừng trị")
})

test("an entry that is not there says so", async () => {
  await armory.open("/items?item=gone")

  assert.match(document.body.textContent!, /Không tìm thấy trang bị này/)
})

test("an arrow key opens the entry beside the one being read", async () => {
  const page = await armory.open("/arcana")

  linkOf("red-attack")!.focus()
  await act(async () =>
    document.activeElement!.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })),
  )
  await flush()

  assert.equal(page.param("item"), "red-old")
})

test("an edit reads as the new value at once and nothing is sent", async () => {
  await armory.open("/items?item=sword")

  await price("310")

  assert.match(text(), /310/)
  assert.match(bar()!.textContent!, /Chưa lưu/)
  assert.deepEqual(armory.writes(), [])
})

test("an edit put back to what it was leaves nothing to save", async () => {
  await armory.open("/items?item=sword")
  await price("310")

  await price("250")

  assert.equal(bar(), null)
})

test("saving a published entry makes its draft for the reason picked", async () => {
  await armory.open("/items?item=sword")
  await price("310")

  await choose(labelled<HTMLSelectElement>("Lý do thay đổi"), "GAME_PATCH:new")
  await click(button("Lưu nháp"), "save")
  await waitFor(() => /Bản nháp #2/.test(bar()?.textContent ?? ""), "The draft is kept")

  const [fork, save] = armory.writes()
  assert.deepEqual([fork!.to, save!.to], ["POST /admin/items/sword/drafts", "PUT /admin/items/sword/drafts/sword-2"])
  assert.deepEqual([fork!.body.cause, fork!.body.effectiveFromPatchVariantId], ["GAME_PATCH", "new"])
  assert.equal((save!.body.content as { price: number }).price, 310)
})

test("what an edit changes opens from the bar", async () => {
  await armory.open("/items?item=sword")
  await price("310")

  await click(bar()!.querySelector('[title="Xem thay đổi"]'), "the state of the edit")

  const changes = await waitFor(() => document.querySelector('[role="dialog"]'), "The changes open")
  assert.match(changes.textContent!, /Giá.*250.*310/)
})

test("an ingredient is found by its name without accents and confirms the recipe", async () => {
  await armory.open("/items?item=bow")
  await click(labelled("Sửa công thức"), "the pencil of the recipe")
  await click(button("Thêm nguyên liệu"), "add")

  await type(labelled<HTMLInputElement>("Tìm nguyên liệu"), "kiem dai")
  const [found, ...others] = document.querySelectorAll("[cmdk-item]")
  await click(found, "the one found")
  await click(button("Lưu nháp"), "save")
  await waitFor(() => armory.writes().length === 2, "The draft is kept")

  assert.equal(others.length, 0)
  const { components, recipeStatus } = armory.writes()[1]!.body.content as ItemContent
  assert.deepEqual(
    { components, recipeStatus },
    { components: [{ itemId: "sword", quantity: 1 }], recipeStatus: "VERIFIED" },
  )
})

test("translating one language leaves the others as they were", async () => {
  const [sword] = armory.state.entries.items
  const texts = [
    { locale: "vi-VN", name: "Kiếm dài", summary: null, description: "Lưỡi thép" },
    { locale: "en-US", name: "Long Sword", summary: null, description: "Steel" },
  ]
  sword!.content.translations = texts
  await armory.open("/items?item=sword")
  await click(labelled("Sửa tên và mô tả"), "the pencil of the text")

  await type(field("Tên hiển thị"), "Kiếm thép")
  await click(button("Lưu nháp"), "save")
  await waitFor(() => armory.writes().length === 2, "The draft is kept")

  const { translations } = armory.writes()[1]!.body.content as ItemContent
  assert.deepEqual(
    translations.map(({ locale, name, description }) => [locale, name, description]),
    [
      ["vi-VN", "Kiếm thép", "Lưỡi thép"],
      ["en-US", "Long Sword", "Steel"],
    ],
  )
})

test("publishing an edit keeps, saves and publishes it in one press", async () => {
  await armory.open("/items?item=sword")
  await price("310")

  await click(button("Xuất bản"), "publish")
  await waitFor(() => !bar(), "Nothing is left to publish")

  assert.deepEqual(
    armory.writes().map(({ to }) => to),
    [
      "POST /admin/items/sword/drafts",
      "PUT /admin/items/sword/drafts/sword-2",
      "POST /admin/items/sword/drafts/sword-2/publish",
    ],
  )
})

test("an edit that only rewrites texts is recorded as a translation", async () => {
  await armory.open("/items?item=sword")
  await click(labelled("Sửa tên và mô tả"), "the pencil of the text")
  await type(field("Tên hiển thị"), "Kiếm rất dài")

  await click(button("Lưu nháp"), "save")
  await waitFor(() => armory.writes().length === 2, "The draft is kept")

  assert.equal(armory.writes()[0]!.body.cause, "TRANSLATION_UPDATE")
})

test("a draft made to translate leaves everything but its words alone", async () => {
  armory.state.entries.items.push({
    id: "sword",
    code: "sword",
    content: item("Kiếm dài"),
    revision: revision("sword", { id: "sword-2", state: "DRAFT", cause: "TRANSLATION_UPDATE", revisionNo: 2 }),
  })
  await armory.open("/items?item=sword")

  assert.ok(labelled("Sửa tên và mô tả"))
  assert.equal(labelled("Sửa chỉ số"), null)
})

test("what the server says no to stays on the page to try again", async () => {
  armory.state.refuse = ({ method }) =>
    method === "PUT" ? Response.json({ code: "CONFLICT" }, { status: 409 }) : undefined
  await armory.open("/items?item=sword")
  await price("310")

  await click(button("Lưu nháp"), "save")
  await waitFor(() => armory.writes().length === 2, "The save was tried")
  await flush()

  assert.match(text(), /310/)
  assert.match(bar()!.textContent!, /Chưa lưu/)
})

test("dropping an edit goes back to what is published", async () => {
  await armory.open("/items?item=sword")
  await price("310")

  await click(button("Bỏ"), "drop")

  assert.equal(bar(), null)
  assert.match(text(), /250/)
})

test("a draft is discarded only after asking", async () => {
  await armory.open("/items?item=shield")

  await click(button("Hủy bản nháp"), "discard")
  assert.deepEqual(armory.writes(), [])
  await answerConfirm("Hủy bản nháp")
  await waitFor(() => !bar(), "The draft is gone")

  assert.deepEqual(
    armory.writes().map(({ to }) => to),
    ["POST /admin/items/shield/drafts/shield-2/discard"],
  )
})

test("what is missing is listed beside the button and opens where it is filled in", async () => {
  armory.state.entries.items.at(-1)!.missingFields = ["price"]
  await armory.open("/items?item=shield")

  await click(document.querySelector('[aria-label^="Xuất bản, còn thiếu 1"]'), "publish")
  await click(
    [...document.querySelectorAll("button")].find((node) => /: chưa có/.test(node.textContent!)),
    "what is missing",
  )

  assert.ok(field("Giá (vàng)"))
})

test("an edit left behind waits in the list under its own group", async () => {
  await armory.open("/items?item=sword")
  await price("310")

  await click(
    [...document.querySelectorAll("button")].find((node) => node.textContent?.startsWith("Đang sửa")),
    "being edited",
  )

  assert.deepEqual(listed(), ["sword", "shield"])
  assert.match(linkOf("sword")!.textContent!, /Chưa lưu/)
  assert.match(linkOf("shield")!.textContent!, /Sẵn sàng xuất bản/)
})

test("the patch in play lists what it changed and how", async () => {
  armory.state.changes = [
    { id: "a", domain: "ITEM", ownerId: "sword", patchVariantId: "new", kinds: ["BUFF"] },
    { id: "b", domain: "ITEM", ownerId: "bow", patchVariantId: "old", kinds: ["NERF"] },
  ]
  await armory.open("/items?list=patch")

  assert.deepEqual(listed(), ["sword"])
  assert.match(linkOf("sword")!.textContent!, /Tăng sức mạnh/)
})

test("filters in the address narrow the list", async () => {
  await armory.open("/arcana?tier=1&stats=physical-attack")

  assert.deepEqual(listed(), ["red-old"])
})

test("an older version is only read, with a way back to the one being worked on", async () => {
  await armory.open("/items?item=shield")
  await click(labelled("Thêm thao tác"), "more")
  await act(async () =>
    labelled("Thêm thao tác").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
  )
  await click(
    [...document.querySelectorAll('[role="menuitem"]')].find((node) => /[Pp]hiên bản/.test(node.textContent!)),
    "versions",
  )
  await click(
    [...document.querySelectorAll('[role="dialog"] button, [role="dialog"] [role="radio"]')].find((node) =>
      /#?1\b/.test(node.textContent!),
    ),
    "the first version",
  )
  await waitFor(() => /Đang xem bản #1/.test(document.body.textContent!), "The older version opens")

  assert.equal(labelled("Sửa phân loại"), null)
  assert.equal(bar(), null)
  await click(button("Về bản đang làm"), "back to the draft")
  assert.ok(labelled("Sửa phân loại"))
})

test("an editor who may only read sees no way to change anything", async () => {
  await armory.open("/items?item=shield", { readOnly: true })

  assert.equal(document.querySelector('.etp-page [aria-label^="Sửa"]'), null)
  assert.equal(bar(), null)
})

test("a new entry takes its code from its name and opens at once", async () => {
  const page = await armory.open()
  await openCreate("Tạo trang bị")

  await type(field("Tên"), "Kiếm Ánh Trăng")
  await click(button("Tạo bản nháp"), "create")
  await waitFor(() => heading() === "Kiếm Ánh Trăng", "The new item opens")

  assert.equal(page.param("item"), "kiem-anh-trang")
  assert.equal(armory.writes()[0]!.body.code, "kiem-anh-trang")
})

test("a new enchantment goes last in the first tier of its branch", async () => {
  await armory.open("/enchantments")
  await openCreate("Tạo phù hiệu")

  await type(field("Tên"), "Tinh linh")
  await click(button("Tạo bản nháp"), "create")
  await waitFor(() => armory.writes().length === 1, "The enchantment is made")

  const content = armory.writes()[0]!.body.content as ReturnType<typeof enchantment>
  assert.deepEqual([content.branchCode, content.tier, content.position], ["light", 1, 3])
})

test("a first draft may say which patch its data is from", async () => {
  armory.state.entries.arcana.push({
    id: "new-red",
    code: "new-red",
    content: arcana("Đỏ mới"),
    revision: revision("new-red", { state: "DRAFT", effectiveFromPatchVariantId: null }),
  })
  await armory.open("/arcana?item=new-red")
  assert.ok(document.querySelector('[aria-label^="Xuất bản, còn thiếu 1"]'))

  await choose(labelled<HTMLSelectElement>("Áp dụng từ patch"), "new")
  await click(button("Lưu nháp"), "save")
  await waitFor(() => armory.writes().length === 1, "The patch is kept")

  assert.equal(armory.writes()[0]!.body.effectiveFromPatchVariantId, "new")
  assert.ok(button("Xuất bản"))
})

test("a spell taken out of the game long ago publishes without a patch", async () => {
  armory.state.entries.spells.push({
    id: "old-spell",
    code: "old-spell",
    content: spell("Phụ trợ cũ", { legacy: true, availability: "REMOVED" }),
    revision: revision("old-spell", { state: "DRAFT", effectiveFromPatchVariantId: null }),
    missingFields: ["effectiveFromPatchVariantId"],
  })
  await armory.open("/spells?item=old-spell")

  await click(button("Xuất bản"), "publish")
  await waitFor(() => armory.writes().length === 1, "It is published")

  assert.equal(armory.writes()[0]!.to, "POST /admin/spells/old-spell/drafts/old-spell-1/publish")
})

test("the board takes the place of an entry and opens the item picked on it", async () => {
  armory.state.entries.items[0]!.content = item("Kiếm dài", {
    shopPositions: [{ categoryCode: "cong", row: 0, column: 0, variant: null }],
  })
  const page = await armory.open()

  await click(linkOf("board"), "the board")
  assert.equal(heading(), undefined)
  await click(
    document.querySelector(
      '[data-item-node="sword"] button[aria-label^="Xem"], [data-item-node="sword"] [aria-label^="Mở"]',
    ),
    "the item",
  )

  assert.deepEqual([page.param("item"), page.param("view")], ["sword", null])
})

/** Opens what the page's own menu makes. */
async function openCreate(label: string) {
  const menu = document.querySelector<HTMLElement>('[aria-label^="Tạo và sắp xếp"]')!
  await act(async () => menu.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })))
  await click(
    [...document.querySelectorAll('[role="menuitem"]')].find((node) => node.textContent?.trim() === label),
    label,
  )
}
