import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { answerConfirm, button, choose, click, confirmDialog, flush, menu, type, waitFor } from "./fixtures/dom"
import { json } from "./fixtures/network"
import { hero, snapshot, value } from "./fixtures/ranking-data"
import { rankingPageTests } from "./fixtures/ranking-page"

const ranking = rankingPageTests()

const lines = () => [...document.querySelectorAll<HTMLElement>(".rkt tbody tr")]
const names = () => lines().map((line) => line.querySelector(".type-label")?.textContent)
const texts = (line: number) => [...lines()[line]!.querySelectorAll("td")].map((cell) => cell.textContent)
const box = (label: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
const focused = () => document.activeElement?.getAttribute("aria-label")
const strip = () => document.querySelector('[aria-label="Số còn trống"]')
const toast = (text: string) =>
  waitFor(() =>
    [...document.querySelectorAll("[data-sonner-toast]")].find((entry) => entry.textContent?.includes(text)),
  )
const saves = () => ranking.writes().filter((write) => write.startsWith("PUT"))

/** Types over a number the way a reader does: into its box, then on to somewhere else. */
async function write(label: string, text: string) {
  await act(async () => box(label).focus())
  await type(box(label), text)
}
const press = (key: string, extra: KeyboardEventInit = {}) =>
  act(async () => {
    document.activeElement!.dispatchEvent(
      new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra }),
    )
  })

test("the strongest heroes come first, each with its own tier", async () => {
  await ranking.open()

  assert.deepEqual(names(), ["Triệu Vân", "Toro", "Quillen"])
  assert.deepEqual(
    lines().map((line) => line.querySelector(".aov-hero-tier")?.textContent),
    ["T0", "T2", "T3"],
  )
})

test("a heading sorts by its column and a second press turns the order round", async () => {
  const page = await ranking.open()

  await click(button("Cấm"))
  assert.deepEqual(names(), ["Triệu Vân", "Toro", "Quillen"])
  await click(button("Cấm"))
  assert.deepEqual(names(), ["Quillen", "Toro", "Triệu Vân"])
  assert.deepEqual([page.param("sort"), page.param("order")], ["BAN_RATE", "asc"])
})

test("a role narrows the table", async () => {
  await ranking.open()
  await click(button("Đấu sĩ"))

  assert.deepEqual(names(), ["Triệu Vân"])
})

test("changes are read against the snapshot before, with who is new and who left", async () => {
  await ranking.open()
  await click(button("Thay đổi"))
  await waitFor(() => lines()[0]?.textContent?.includes("−") || lines()[0]?.textContent?.includes("+"))

  const toro = names().indexOf("Toro")
  assert.deepEqual(texts(toro).slice(1, 4), ["+0.52", "+1.00", "−3.00"])
  assert.match(lines()[names().indexOf("Quillen")]!.textContent!, /mới/)
  assert.match(document.body.textContent!, /Không còn trên bảng: Aya/)
})

test("numbers are typed over and saved together", async () => {
  await ranking.open()
  await write("Toro, Tỷ lệ thắng", "50,1")
  await write("Triệu Vân, Hạ gục mỗi trận", "7")
  assert.deepEqual(saves(), [])

  await click(button("Lưu 2 số"))
  await toast("Đã lưu 2 số.")

  assert.deepEqual([ranking.value("toro", "WIN_RATE").number, ranking.value("zanis", "KILLS").number], [50.1, 7])
  assert.equal(document.querySelector('[aria-label="Số chưa lưu"]'), null)
})

test("typing back what is recorded leaves nothing to save", async () => {
  await ranking.open()
  await write("Toro, Tỷ lệ thắng", "50")
  await write("Toro, Tỷ lệ thắng", "49,42")

  assert.equal(document.querySelector('[aria-label="Số chưa lưu"]'), null)
})

test("a text that is no number says so and is held back", async () => {
  await ranking.open()
  await write("Toro, Tỷ lệ thắng", "49x")

  assert.match(document.body.textContent!, /Gõ như 49,42/)
  assert.equal(button("Lưu")!.hasAttribute("disabled"), true)
})

test("the missing numbers are one press away, ready to be typed", async () => {
  const page = await ranking.open()
  assert.match(strip()!.textContent!, /1 số của Quillen chưa có trên ảnh/)

  await click(button("Nhập tay"))

  assert.equal(page.param("show"), "open")
  assert.deepEqual(names(), ["Quillen"])
  assert.equal(focused(), "Quillen, Hạ gục mỗi trận")
})

test("with the last missing number saved, every hero is back", async () => {
  await ranking.open("/ranking?show=open")
  await write("Quillen, Hạ gục mỗi trận", "5,2")
  await press("Enter", { ctrlKey: true })
  await waitFor(() => names().length === 3)

  assert.equal(ranking.value("quillen", "KILLS").needsReview, false)
  assert.equal(strip(), null)
})

test("Enter says a number in doubt is right and goes on to the next hero", async () => {
  Object.assign(ranking.value("zanis", "KILLS"), { needsReview: true, note: "Số cuối bị mờ." })
  await ranking.open()
  await act(async () => box("Triệu Vân, Hạ gục mỗi trận").focus())
  assert.match(document.body.textContent!, /Số cuối bị mờ/)

  await press("Enter")

  assert.equal(focused(), "Toro, Hạ gục mỗi trận")
  await click(button("Lưu 1 số"))
  await toast("Đã lưu 1 số.")
  assert.deepEqual([ranking.value("zanis", "KILLS").needsReview, ranking.value("zanis", "KILLS").number], [false, 7.46])
})

test("a snapshot goes on the Wiki with its missing numbers left out", async () => {
  await ranking.open()
  await click(button("Đưa lên Wiki"))
  assert.match(confirmDialog()!.textContent!, /1 số của Quillen để trống/)

  await answerConfirm("Đưa lên Wiki")
  await toast("Số liệu đã lên Wiki")

  assert.notEqual(ranking.state.snapshots[0]!.confirmedAt, null)
  assert.equal(strip(), null, "what was accepted is not asked about again")
})

test("a snapshot waits for what is typed on it before it goes on the Wiki", async () => {
  await ranking.open()
  await write("Toro, Tỷ lệ thắng", "50,1")

  assert.equal(button("Đưa lên Wiki")!.hasAttribute("disabled"), true)
})

test("a number emptied on the Wiki is left out there and the rest stays", async () => {
  ranking.state.snapshots[0]!.confirmedAt = "2026-12-21T00:00:00Z"
  await ranking.open()
  await write("Toro, Tỷ lệ cấm", "")
  await click(button("Lưu 1 số"))
  await toast("Đã lưu 1 số.")

  assert.equal(ranking.value("toro", "BAN_RATE").number, null)
  assert.notEqual(ranking.state.snapshots[0]!.confirmedAt, null)
})

test("the numbers a live snapshot lacks are still found in its menu", async () => {
  ranking.state.snapshots[0]!.confirmedAt = "2026-12-21T00:00:00Z"
  await ranking.open()
  await menu("Thao tác với số liệu", "Nhập 1 số còn trống")

  assert.deepEqual(names(), ["Quillen"])
})

test("one number that fails stays typed while the others are saved", async () => {
  ranking.state.refuse = ({ method, pathname }) =>
    method === "PUT" && pathname.includes("/heroes/toro/")
      ? json({ code: "CONFLICT", detail: "Số này vừa được đổi." }, 409)
      : undefined
  await ranking.open()
  await write("Toro, Tỷ lệ thắng", "50,1")
  await write("Triệu Vân, Tỷ lệ thắng", "55")
  await click(button("Lưu 2 số"))
  await toast("1 số chưa lưu được")

  assert.equal(box("Toro, Tỷ lệ thắng").value, "50,1")
  assert.ok(button("Lưu 1 số"))
})

test("another day is asked about first when something is typed", async () => {
  const page = await ranking.open()
  await write("Toro, Tỷ lệ thắng", "50,1")
  await choose(document.querySelector<HTMLSelectElement>('[aria-label="Ngày cập nhật"]')!, "before")
  assert.match(confirmDialog()!.textContent!, /Còn 1 số chưa lưu/)

  await answerConfirm("Bỏ và mở")
  await waitFor(() => names().includes("Aya"))
  assert.equal(page.param("snapshot"), "before")
})

test("servers are offered once there is more than one, each at its newest snapshot", async () => {
  ranking.state.snapshots.push(snapshot("thai", [hero("krixi", "Krixi", [51, 10, 1])], { regionCode: "TH" }))
  const page = await ranking.open()
  assert.deepEqual(names()[0], "Triệu Vân", "Vietnam opens first")

  await click(button("Thái Lan"))
  await waitFor(() => names()[0] === "Krixi")
  assert.equal(page.param("snapshot"), "thai")
})

test("the picture a number was read from shows while it is pointed at", async () => {
  const sha256 = "a".repeat(64)
  const [now] = ranking.state.snapshots
  now!.images = [{ imageId: sha256, board: "RATES", pageNo: 1, fileName: "page-1.png", width: 2400, height: 1080 }]
  ranking.value("toro", "WIN_RATE").source = { imageId: sha256, x: 979, y: 431, width: 140, height: 43 }
  await ranking.open()
  assert.equal(document.querySelector(".rke"), null)

  await act(async () => box("Toro, Tỷ lệ thắng").focus())

  await waitFor(() => document.querySelector<HTMLImageElement>(".rke img")?.src === `https://bucket.test/${sha256}`)
  await click(button("Xem cả ảnh: Toro, tỷ lệ thắng"))
  assert.match(document.querySelector('[role="dialog"]')!.textContent!, /page-1\.png/)
})

test("a snapshot can be deleted, and the page goes on with the one left", async () => {
  await ranking.open()
  await menu("Thao tác với số liệu", "Xóa số liệu")
  await answerConfirm("Xóa số liệu")
  await waitFor(() => names().includes("Aya"))

  assert.deepEqual(ranking.writes(), ["DELETE /admin/ranking-snapshots/now"])
})

test("without the right to write, the numbers can only be read", async () => {
  ranking.state.capabilities = ["catalog:read"]
  await ranking.open()

  assert.equal(box("Toro, Tỷ lệ thắng").disabled, true)
  assert.equal(button("Đưa lên Wiki")!.hasAttribute("disabled"), true)
})

test("a phone lists the heroes and opens the numbers of one in a sheet", async () => {
  await ranking.open("/ranking?sort=BAN_RATE", { phone: true })
  const heroes = () => [...document.querySelectorAll<HTMLElement>(".rkl")]
  assert.match(heroes()[0]!.textContent!, /Triệu Vân.*13\.47%/)

  await click(heroes().find((entry) => entry.textContent!.includes("Quillen")))
  await flush()
  await write("Quillen, Hạ gục mỗi trận", "5,2")
  await click(button("Lưu"))
  await toast("Đã lưu 1 số.")

  assert.equal(ranking.value("quillen", "KILLS").number, 5.2)
})

test("a snapshot keeps the numbers nobody could read apart from those in doubt", async () => {
  ranking.state.snapshots[0]!.heroes[0]!.values.push(value("GOLD", 570, { needsReview: true }))
  await ranking.open()

  assert.match(strip()!.textContent!, /2 số của Toro và Quillen chưa có hoặc chưa chắc/)
})
