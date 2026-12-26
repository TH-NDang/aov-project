import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { button, click, flush, type, waitFor } from "./fixtures/dom"
import { itemChange, patchPageTests, TEST_BUILD } from "./fixtures/patch-page"

const patch = patchPageTests()

const tabs = () =>
  [...document.querySelectorAll('[aria-label="Nội dung patch"] button')].map((tab) => tab.textContent?.trim())
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')
const chosen = () => button("Patch ")?.getAttribute("aria-label")

async function openTool(name: string) {
  const menu = button("Thiết lập patch")!
  await act(async () => menu.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })))
  await flush()
  const item = [...document.querySelectorAll('[role="menuitem"]')].find((entry) => entry.textContent?.trim() === name)
  await click(item, name)
}

test("the page opens on the patch being played, with how much it holds of everything", async () => {
  patch.state.items = [itemChange(), itemChange({ id: "elsewhere", ownerId: "shield", patchVariantId: "old" })]
  patch.state.notes = "Ghi chú A\nGhi chú B"
  await patch.open()

  assert.equal(chosen(), "Patch 10/12/2026, đổi patch")
  await waitFor(() => tabs().every((tab) => /\d$/.test(tab ?? "")), "Every count is read")
  assert.deepEqual(tabs(), ["Tướng2", "Trang bị1", "Phù hiệu0", "Ngọc0", "Phụ trợ0", "Khác2"])
})

test("another patch is picked from the list of its season", async () => {
  await patch.open()

  await click(button("Patch "), "picker")
  assert.match((await waitFor(dialog)).textContent ?? "", /S4 2026.*10\/12\/2026.*Đang áp dụng.*26\/11\/2026/)
  await click(
    [...document.querySelectorAll('[role="option"]')].find((option) => option.textContent?.includes("26/11/2026")),
    "older patch",
  )
  assert.equal(chosen(), "Patch 26/11/2026, đổi patch")
  await waitFor(() => document.body.textContent?.includes("Patch chưa có tướng nào."))
})

test("a season in the address stands for its newest patch", async () => {
  await patch.open("/game-configuration?season=season")

  assert.equal(chosen(), "Patch 10/12/2026, đổi patch")
})

test("a patch's schedule and its videos open from the menu, over the page", async () => {
  await patch.open()

  await openTool("Lịch phát hành")
  assert.match(dialog()?.querySelector("h2")?.textContent ?? "", /Lịch phát hành, 10\/12\/2026/)
  assert.ok(dialog()?.querySelector('[aria-label="Lịch phát hành theo thị trường"]'))
})

test("an address with the markets opens them over the patch", async () => {
  await patch.open("/game-configuration?tab=markets")

  const markets = await waitFor(() => document.querySelector('[role="dialog"] [aria-label="Thị trường"]'))
  assert.match(markets.textContent ?? "", /S4 2026.*10\/12\/2026/)
  assert.ok(document.querySelector('[aria-label="Gán mùa cho Việt Nam"]'))
  assert.ok(document.querySelector('[aria-label="Ghi lịch mùa cho Thái Lan"]'))
  // With a single shared ruleset its name says nothing.
  assert.doesNotMatch(markets.textContent ?? "", /Shared gameplay/)
  await click(button("Close"), "close")
  assert.equal(dialog(), null)
})

test("an item is picked first, then its change is written with the patch's own link as the source", async () => {
  patch.state.items = [itemChange()]
  await patch.open("/game-configuration?domain=items")

  await waitFor(() => document.body.textContent?.includes("Tăng công"))
  await click(await waitFor(() => !button("Thêm trang bị")?.disabled && button("Thêm trang bị")), "add item")
  const options = await waitFor(() => {
    const found = [...document.querySelectorAll('[role="option"]')]
    return found.length === 2 && found
  })
  assert.equal(options.find((option) => option.textContent?.includes("Đã ghi"))?.getAttribute("aria-disabled"), "true")
  await click(
    options.find((option) => option.textContent?.includes("Khiên lớn")),
    "item",
  )
  await waitFor(() => dialog()?.querySelector("h2")?.textContent === "Khiên lớn")
  await click(await waitFor(() => button("Mới", dialog()!)), "kind")
  const source = document.querySelector<HTMLInputElement>('[aria-label="Liên kết nguồn xác minh"]')!
  assert.equal(source.value, "https://lienquan.garena.vn/patch")
  await type(document.querySelector<HTMLTextAreaElement>('[aria-label="Tóm tắt thay đổi"]')!, "Trang bị mới")
  await click(button("Xác nhận lịch sử"), "save")

  await waitFor(() => patch.writes().length === 1, "The change is sent")
  assert.deepEqual(patch.writes()[0], {
    method: "POST",
    pathname: "/admin/items/shield/changes",
    body: {
      patchVariantId: "new",
      toRevisionId: "shield-revision",
      fromRevisionId: null,
      kinds: ["ADDED"],
      translations: [{ locale: "vi-VN", text: "Trang bị mới" }],
      sourceUrl: "https://lienquan.garena.vn/patch",
    },
  })
  await waitFor(() => !dialog(), "The sheet closes after saving")
})

test("what is recorded for a patch on the test server can be recorded again", async () => {
  patch.state.patches = [TEST_BUILD]
  patch.state.items = [
    itemChange({
      ownerId: "shield",
      patchVariantId: "test",
      kinds: ["ADDED"],
      summary: "Giá 900",
      sourceUrl: "https://www.rov.in.th/notes",
    }),
  ]
  await patch.open("/game-configuration?patch=test&domain=items")

  await click(await waitFor(() => !button("Thêm trang bị")?.disabled && button("Thêm trang bị")), "add item")
  const recorded = await waitFor(() =>
    [...document.querySelectorAll('[role="option"]')].find((option) => option.textContent?.includes("Đã ghi")),
  )
  assert.notEqual(recorded.getAttribute("aria-disabled"), "true")
  await click(recorded, "item")
  const summary = await waitFor(() => document.querySelector<HTMLTextAreaElement>('[aria-label="Tóm tắt thay đổi"]'))
  assert.equal(summary.value, "Giá 900")
  await type(summary, "Giá 850")
  await click(
    await waitFor(() => !button("Thay nội dung đã ghi")?.disabled && button("Thay nội dung đã ghi")),
    "replace",
  )

  await waitFor(() => patch.writes().length === 1, "The change is sent")
  assert.deepEqual(patch.writes()[0].body, {
    patchVariantId: "test",
    toRevisionId: "shield-test-revision",
    fromRevisionId: null,
    kinds: ["ADDED"],
    translations: [{ locale: "vi-VN", text: "Giá 850" }],
    sourceUrl: "https://www.rov.in.th/notes",
  })
})

test("editors write the other notes where readers read them", async () => {
  patch.state.notes = "Ghi chú A\nGhi chú B"
  await patch.open("/game-configuration?domain=general")

  assert.equal((await waitFor(() => document.querySelector("textarea"))).value, "Ghi chú A\nGhi chú B")
})
