import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { ModeContent } from "../src/features/game-modes/game-mode-api"
import { answerConfirm, button, choose, click, confirmDialog, flush, menu, type, waitFor } from "./fixtures/dom"
import { gameModesTests, modeContent } from "./fixtures/game-modes-page"

const modes = gameModesTests()

const field = <E extends HTMLElement = HTMLInputElement>(label: string) =>
  waitFor(() => document.querySelector<E>(`[aria-label="${label}"]:is(input, textarea, select)`), `No field ${label}`)
const bar = () => document.querySelector<HTMLElement>(".dbr")
const entry = () => document.querySelector<HTMLElement>(".etp-page")!
const calls = () => modes.writes().map(({ call }) => call)
/** Opens one mode with its page loaded. */
async function open(id: string) {
  const page = await modes.open(`/game-modes/${id}`)
  await waitFor(() => document.querySelector(".gmp-top"), "The mode is shown")
  return page
}

test("a length is read from one number or two, in any order, and from nothing", async () => {
  const { readDuration } = await import("../src/features/game-modes/mode-facts")
  assert.deepEqual(readDuration("20-30"), { minMinutes: 20, maxMinutes: 30 })
  assert.deepEqual(readDuration("30 đến 20 phút"), { minMinutes: 20, maxMinutes: 30 })
  assert.deepEqual(readDuration("15"), { minMinutes: 15, maxMinutes: 15 })
  assert.equal(readDuration("  "), null)
})

test("a mode with nothing to save shows no bar", async () => {
  await open("dau-moc")
  assert.equal(bar(), null)
})

test("changing a published mode and keeping it opens a draft by itself", async () => {
  await open("dau-moc")

  await click(button("Sửa thời lượng: 8–10"))
  await type(await field("Thời lượng"), "12-15")
  assert.match(bar()!.textContent!, /Chưa lưu/)
  await click(button("Lưu nháp"))

  await waitFor(() => /Bản nháp #3/.test(bar()?.textContent ?? ""), "The draft is kept")
  assert.deepEqual(calls(), ["POST /dau-moc/drafts", "PUT /dau-moc/drafts/rev-3"])
  assert.deepEqual(modes.newest("dau-moc").content.duration, { minMinutes: 12, maxMinutes: 15 })
  assert.equal(modes.newest("dau-moc").revision.state, "DRAFT")
})

test("publishing saves what is typed on its way, with the note once", async () => {
  await open("dau-moc")
  await choose(await field<HTMLSelectElement>("Mở khi nào"), "CLOSED")
  await type(await field("Ghi chú thay đổi"), "Đã đóng")
  await click(button("Xuất bản", bar()!))

  await waitFor(() => bar() === null, "Nothing waits any more")
  assert.deepEqual(calls(), ["POST /dau-moc/drafts", "PUT /dau-moc/drafts/rev-3", "POST /dau-moc/drafts/rev-3/publish"])
  assert.deepEqual(modes.writes()[2]!.body, { expectedVersion: 1, changeNote: "Đã đóng" })
  assert.equal(modes.newest("dau-moc").content.availability?.status, "CLOSED")
})

test("a value typed back to what it was leaves nothing to save", async () => {
  await open("dau-moc")
  await click(button("Sửa tên: Đấu móc"))
  await type(await field("Tên"), "Đấu móc mới")
  assert.ok(bar())
  await type(await field("Tên"), "Đấu móc")
  assert.equal(bar(), null)
})

test("a draft with something missing lists it, and a click brings that fact to hand", async () => {
  modes.state.versions["dau-moc"]![0]!.content = modeContent("Đấu móc", "ENTERTAINMENT", { availability: null })
  modes.state.versions["dau-moc"]![0]!.revision.state = "DRAFT"
  await open("dau-moc")

  await click(button("Xuất bản, còn thiếu 1 mục"))
  await click(await waitFor(() => button("Mở khi nào")))

  assert.equal(document.activeElement?.getAttribute("aria-label"), "Mở khi nào")
  assert.deepEqual(calls(), [])
})

test("publishing something typed that still lacks a fact keeps it as a draft and says so", async () => {
  modes.state.versions["dau-moc"]![0]!.content = modeContent("Đấu móc", "ENTERTAINMENT", { availability: null })
  await open("dau-moc")
  await click(button("Thêm số người"))
  await type(await field("Số người"), "5v5")
  await click(button("Xuất bản", bar()!))

  const failure = await waitFor(() => document.querySelector('[aria-label="Điều kiện xuất bản"] [role="alert"]'))
  assert.match(failure.textContent!, /Đã lưu nháp/)
  assert.deepEqual(calls(), ["POST /dau-moc/drafts", "PUT /dau-moc/drafts/rev-3"])
  assert.equal(modes.newest("dau-moc").content.playersLabel, "5v5")
})

test("cancelling a draft asks first and sends nothing when refused", async () => {
  modes.state.versions["dau-moc"]![0]!.revision.state = "DRAFT"
  modes.state.versions["dau-moc"]![1]!.revision.state = "PUBLISHED"
  await open("dau-moc")

  await click(button("Hủy bản nháp"))
  assert.match((await waitFor(confirmDialog)).textContent!, /Hủy bản nháp này\?/)
  await answerConfirm("Giữ lại")
  assert.deepEqual(calls(), [])

  await click(button("Hủy bản nháp"))
  await answerConfirm("Hủy bản nháp")
  await waitFor(() => /Bản cũ\./.test(entry().textContent!), "The published version is shown")
  assert.deepEqual(calls(), ["POST /dau-moc/drafts/rev-2/discard"])
})

test("leaving a mode with something typed asks first", async () => {
  const page = await open("dau-moc")
  await click(button("Sửa tên: Đấu móc"))
  await type(await field("Tên"), "Đấu móc mới")

  await page.go("/")
  await answerConfirm("Ở lại chỉnh sửa")
  assert.equal(page.address(), "/game-modes/dau-moc")
  assert.ok(button("Sửa tên: Đấu móc mới"))

  await page.go("/")
  await answerConfirm("Bỏ thay đổi")
  await waitFor(() => page.address() === "/", "The page is left")
})

test("a picture picked for a mode is uploaded, and what was typed meanwhile stays", async () => {
  await open("3v3")
  const picker = document.querySelector<HTMLInputElement>('.gmp-art input[type="file"]')!
  let finish = () => {}
  modes.state.refuse = ({ pathname }) =>
    pathname === "/up" ? new Promise((resolve) => (finish = () => resolve(undefined))) : undefined
  Object.defineProperty(picker, "files", {
    configurable: true,
    value: [new File(["x"], "3v3.png", { type: "image/png" })],
  })
  await act(async () => {
    picker.dispatchEvent(new window.Event("change", { bubbles: true }))
  })
  await flush()
  assert.match(entry().textContent!, /Đang tải ảnh/)

  await click(button("Thêm số người"))
  await type(await field("Số người"), "3v3")
  finish()

  await waitFor(() => entry().querySelector(".gmp-art img")?.getAttribute("src") === "blob:picked", "The picture shows")
  await click(button("Lưu nháp"))
  await waitFor(() => modes.newest("3v3").revision.state === "DRAFT")
  assert.equal(modes.newest("3v3").content.artAssetId, "new-art")
  assert.equal(modes.newest("3v3").content.playersLabel, "3v3")
})

test("an older version opens to be read only, and one click goes back", async () => {
  await open("dau-moc")
  await menu("Thao tác khác với chế độ này", "Phiên bản #2Đã xuất bản")
  await click(await waitFor(() => [...document.querySelectorAll('[role="dialog"] [role="radio"]')].at(-1)))

  await waitFor(() => /Bản cũ\./.test(entry().textContent!), "The older version is shown")
  assert.match(entry().textContent!, /Đang xem bản #1, không sửa được/)
  assert.equal(entry().querySelectorAll(".fct-edit, .fct-add, select, input").length, 0)

  await click(button("Về bản đang làm"))
  assert.match(entry().textContent!, /Kéo đối phương rồi hạ gục/)
  assert.ok(button("Sửa tên: Đấu móc"))
})

test("someone who may only read gets the page without a single field", async () => {
  modes.state.capabilities = ["catalog:read"]
  await open("dau-moc")
  assert.match(entry().textContent!, /Điểm hạ gục/)
  assert.equal(entry().querySelectorAll(".fct-edit, .fct-add, select, input").length, 0)
  assert.equal(button("Thêm luật", entry()), undefined)
})

const rules = () => modes.newest<ModeContent>("dau-moc").content.rules
const save = async () => {
  await click(button("Lưu nháp"))
  await waitFor(() => modes.newest("dau-moc").revision.state === "DRAFT", "The draft is kept")
}

test("a click on a rule opens it where it stands", async () => {
  await open("dau-moc")
  await click([...document.querySelectorAll(".rls-rule h4")].find((title) => title.textContent === "Hòa điểm"))
  await type(await field<HTMLTextAreaElement>("Nội dung"), "Đấu thêm 1 phút.")
  await click(button("Xong"))
  await save()

  assert.deepEqual(rules()[1], { group: "Cách thắng", title: "Hòa điểm", body: "Đấu thêm 1 phút." })
})

test("a rule added to a group and left empty goes as it came", async () => {
  await open("dau-moc")
  await click(button("Thêm luật vào Cách thắng"))
  await field("Tiêu đề")
  await click(button("Xong"))
  assert.equal(document.querySelectorAll(".rls-rule").length, 3)
  assert.equal(bar(), null)
})

test("renaming a group renames it on every rule in it", async () => {
  await open("dau-moc")
  await click(button("Cách thắng"))
  const name = await field("Tên nhóm")
  await type(name, "Thắng thua")
  await act(async () => {
    name.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  })
  await save()

  assert.deepEqual(
    rules().map((rule) => rule.group),
    ["Thắng thua", "Thắng thua", "Luật riêng"],
  )
})

test("rows that were added and never filled in are not sent", async () => {
  await open("dau-moc")
  await click(button("Vật phẩm riêng"))
  await type(await field("Tên vật phẩm"), "Găng móc")
  await click(button("Thêm", document.querySelector("[data-part-form]")!))
  assert.equal(document.querySelectorAll('[aria-label="Tên vật phẩm"]').length, 2)
  await save()

  assert.deepEqual(
    modes.newest("dau-moc").content.specialItems.map((item) => item.name),
    ["Găng móc"],
  )
})

test("an enchantment keeps the list, the group and the tier it is filed under", async () => {
  await open("dau-moc")
  await click(button("Vật phẩm riêng"))
  await type(await field("Tên vật phẩm"), "Bùa lực sĩ")
  await type(await field("Danh sách của vật phẩm"), "Phù hiệu")
  await type(await field("Nhóm vật phẩm"), "Thông dụng")
  await choose(await field<HTMLSelectElement>("Cấp vật phẩm"), "BASIC")
  await click(button("Thêm", document.querySelector("[data-part-form]")!))
  await save()

  assert.deepEqual(
    modes.newest("dau-moc").content.specialItems.map(({ name, section, group, tier }) => [name, section, group, tier]),
    [["Bùa lực sĩ", "Phù hiệu", "Thông dụng", "BASIC"]],
  )
})
