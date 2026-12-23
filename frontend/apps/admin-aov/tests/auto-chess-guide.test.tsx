import assert from "node:assert/strict"
import { test } from "node:test"
import type { GuideContent } from "../src/features/game-modes/game-mode-api"
import { button, click, menu, type, waitFor } from "./fixtures/dom"
import { gameModesTests, guideSample } from "./fixtures/game-modes-page"

const modes = gameModesTests()

const GUIDE = "/game-modes/co-lien-quan/auto-chess"
const KEY = "co-lien-quan/auto-chess"
const calls = () => modes.writes().map(({ call }) => call)
const guide = () => modes.newest<GuideContent>(KEY)
const tab = (name: string) =>
  [...document.querySelectorAll<HTMLAnchorElement>(".ptb-tab")].find((link) => link.textContent?.startsWith(name))
const entryName = () => document.querySelector(".gmd-form h2")?.textContent?.trim()

async function open(address = GUIDE, options?: { phone?: boolean }) {
  const page = await modes.open(address, options)
  await waitFor(() => tab("Quân cờ"), "The guide is shown")
  return page
}

test("the parts of the guide are tabs with what each holds, and the address keeps the one open", async () => {
  const page = await open()
  assert.equal(tab("Quân cờ")!.textContent, "Quân cờ3")

  await click(tab("Phe/Nghề"))

  assert.equal(page.address(), `${GUIDE}?part=traits`)
  assert.ok(document.querySelector('[aria-label="Tìm trong phe/nghề"]'))
})

test("a missing field opens its own part with the entry it is about", async () => {
  modes.state.versions[KEY]![0]!.content = {
    ...guideSample(),
    units: guideSample().units.map((unit, at) => (at === 2 ? { ...unit, name: "" } : unit)),
  }
  const page = await open(`${GUIDE}?part=traits`)

  await click(button("Xuất bản, còn thiếu 1 mục"))
  await click(await waitFor(() => button("thiếu Phe/Nghề")))

  assert.equal(page.address(), `${GUIDE}?part=units`)
  const rows = [...document.querySelectorAll(".gmd-row")]
  const current = rows.find((row) => row.getAttribute("aria-current") === "true")
  assert.match(current!.textContent!, /chưa đặt tên/)
})

test("a phone shows the list first, then the entry that was picked", async () => {
  await open(GUIDE, { phone: true })
  const shown = () => document.querySelector(".gmd")!.hasAttribute("data-open")
  assert.equal(shown(), false)

  const second = [...document.querySelectorAll(".gmd-row")][1]!
  await click(second)
  assert.equal(shown(), true)
  assert.ok(second.textContent!.includes(entryName()!))

  await click(document.querySelector(".gmd-back"))
  assert.equal(shown(), false)
})

test("the whole guide can be changed as text and is saved over the draft that is open", async () => {
  await open()
  await menu("Thao tác khác", "Xem và sửa bằng JSON")
  const text = await waitFor(() => document.querySelector<HTMLTextAreaElement>('textarea[aria-label="JSON"]'))
  await type(text, "{")
  await click(button("Áp dụng"))
  assert.match(document.querySelector('[role="dialog"] [role="alert"]')!.textContent!, /JSON không hợp lệ/)

  await type(text, JSON.stringify({ ...guideSample(), edition: "Mùa 2" }))
  await click(button("Áp dụng"))
  await click(button("Lưu nháp"))

  await waitFor(() => guide().content.edition === "Mùa 2", "The guide is saved")
  assert.deepEqual(calls(), ["PUT /co-lien-quan/auto-chess/drafts/rev-1"])
})

test("a mode without a guide starts one from an empty page", async () => {
  delete modes.state.versions[KEY]
  await modes.open(GUIDE)

  await click(await waitFor(() => button("Bắt đầu trống")))

  await waitFor(() => calls().length === 1, "A draft is started")
  assert.deepEqual(modes.writes(), [
    { call: "POST /co-lien-quan/auto-chess/drafts", body: { changeNote: "Nháp trống" } },
  ])
})

const lineups = () => [...document.querySelectorAll("li strong")].map((name) => name.textContent)

test("the community lineups load the next page as the editor reaches the end", async () => {
  await open(`${GUIDE}?part=community`)
  await waitFor(() => lineups().length === 30)

  modes.intersections.intersect(await waitFor(() => document.querySelector('[aria-label="Đang tải thêm đội hình…"]')))

  await waitFor(() => lineups().length === 45)
  assert.equal(lineups().at(-1), "Đội hình 45")
  assert.equal(document.querySelector('[aria-label="Đang tải thêm đội hình…"]'), null, "The last page ends the list")
})

test("a lineup is hidden only with a reason, and shown again with one click", async () => {
  await open(`${GUIDE}?part=community`)
  await click(await waitFor(() => button("Ẩn Đội hình 2")))
  const reason = await waitFor(() => document.querySelector<HTMLInputElement>('[aria-label="Lý do ẩn Đội hình 2"]'))
  const send = button("Ẩn", reason.closest("form")!)!
  assert.equal(send.disabled, true)

  await type(reason, "Tên phản cảm")
  await click(send)
  await waitFor(() => button("Hiện lại Đội hình 2"), "The lineup is hidden")
  assert.deepEqual(modes.writes()[0]!.body, { expectedVersion: 1, hidden: true, reason: "Tên phản cảm" })
  assert.match(document.body.textContent!, /Lý do ẩn: Tên phản cảm/)

  await click(button("Hiện lại Đội hình 2"))
  await waitFor(() => button("Ẩn Đội hình 2"), "The lineup is back")
  assert.deepEqual(modes.writes()[1]!.body, { expectedVersion: 2, hidden: false })
})
