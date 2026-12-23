import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { button, choose, click, flush, type, waitFor } from "./fixtures/dom"
import { gameModesTests, modeContent } from "./fixtures/game-modes-page"
import { json } from "./fixtures/network"

const modes = gameModesTests()

const names = () => [...document.querySelectorAll(".gml-link .type-label")].map((name) => name.textContent)
const pageTitle = () => document.querySelector(".etp-name")?.textContent?.trim()

const press = async (target: Element, code: string) => {
  await act(async () => {
    target.dispatchEvent(new window.KeyboardEvent("keydown", { key: code, code, bubbles: true, cancelable: true }))
    // The library takes the keys of a held row from the next task on.
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  await flush()
}
/** Moves a row one place down the way the keyboard does it. */
async function moveDown(name: string) {
  const grip = await waitFor(() => button(`Dời ${name}`))
  grip.focus()
  await press(grip, "Space")
  await press(document.body, "ArrowDown")
  await press(document.body, "Space")
}
const orders = () => modes.writes().filter(({ call }) => call === "PUT /order")

test("the modes stand group by group in the order readers get them, and the first one is open", async () => {
  const page = await modes.open()

  assert.deepEqual(names(), ["5v5", "3v3", "1v1", "Cờ Liên Quân", "Đấu móc"])
  assert.deepEqual(
    [...document.querySelectorAll(".gml-title")].map((title) => title.textContent),
    ["PVP 3", "Giải trí 2"],
  )
  await waitFor(() => page.address() === "/game-modes/5v5", "The first mode opens")
  assert.equal(document.querySelector('.gml-link[aria-current="page"]')?.textContent, "5v5")
})

test("a phone lists the modes first and comes back to the list from one", async () => {
  const page = await modes.open("/game-modes", { phone: true })
  assert.equal(page.address(), "/game-modes")

  await click(document.querySelector('[data-entry="3v3"]'))
  assert.equal(page.address(), "/game-modes/3v3")
  await click(await waitFor(() => button("Về danh sách")))

  assert.equal(page.address(), "/game-modes")
})

test("the list narrows to the modes without a picture and keeps that in the address", async () => {
  const page = await modes.open("/game-modes/5v5")

  await click(button("Thiếu ảnh 1"))

  assert.deepEqual(names(), ["3v3"])
  assert.equal(page.address(), "/game-modes/5v5?show=art")
})

test("a row moved by keys sends the new order of its whole group, and can be put back", async () => {
  await modes.open("/game-modes/5v5")

  await moveDown("5v5")
  await waitFor(() => orders().length === 1, "The order is sent")
  assert.deepEqual(orders()[0]!.body, { ids: ["3v3", "5v5", "1v1"] })
  assert.deepEqual(names(), ["3v3", "5v5", "1v1", "Cờ Liên Quân", "Đấu móc"])

  await click(await waitFor(() => button("Hoàn tác")))
  await waitFor(() => orders().length === 2, "The old order is sent")
  assert.deepEqual(orders()[1]!.body, { ids: ["5v5", "3v3", "1v1"] })
  assert.deepEqual(names().slice(0, 3), ["5v5", "3v3", "1v1"])
})

test("in a narrowed list a row still moves among its whole group", async () => {
  modes.state.versions["1v1"]![0]!.content = modeContent("1v1", "PVP", { artAssetId: null })
  await modes.open("/game-modes/5v5?show=art")
  assert.deepEqual(names(), ["3v3", "1v1"])

  await moveDown("3v3")

  await waitFor(() => orders().length === 1, "The order is sent")
  assert.deepEqual(orders()[0]!.body, { ids: ["5v5", "1v1", "3v3"] })
})

test("an order the server refuses goes back to how it was", async () => {
  modes.state.refuse = ({ pathname }) =>
    pathname.endsWith("/order") ? json({ code: "GAME_MODE_CONFLICT" }, 409) : undefined
  await modes.open("/game-modes/5v5")

  await moveDown("5v5")

  await waitFor(() => orders().length === 1, "The order is sent")
  await waitFor(() => names()[0] === "5v5", "The old order is shown again")
})

test("someone who may not publish reads the order but cannot move a row", async () => {
  modes.state.capabilities = ["gamemode:write"]
  await modes.open("/game-modes/5v5")

  assert.equal(names().length, 5)
  assert.equal(document.querySelectorAll(".gml-grip").length, 0)
})

test("a new mode takes its code from its name and opens as a draft", async () => {
  const page = await modes.open("/game-modes/5v5")
  await click(button("Thêm chế độ"))
  const dialog = await waitFor(() => document.querySelector('[role="dialog"]'))
  const [name, code] = dialog.querySelectorAll("input")

  await type(name!, "Đấu Nhân Bản")
  assert.equal(code!.value, "dau-nhan-ban")
  await choose(dialog.querySelector("select")!, "PVP")
  await click(button("Tạo bản nháp", dialog))

  await waitFor(() => page.address() === "/game-modes/dau-nhan-ban", "The new mode opens")
  assert.deepEqual(modes.writes(), [
    { call: "POST ", body: { code: "dau-nhan-ban", name: "Đấu Nhân Bản", group: "PVP" } },
  ])
  assert.ok(names().includes("Đấu Nhân Bản"))
  assert.equal(pageTitle(), "Đấu Nhân Bản")
})

test("a code that is taken says so in the dialog and keeps what was typed", async () => {
  modes.state.refuse = ({ method }) => (method === "POST" ? json({ code: "GAME_MODE_CODE_TAKEN" }, 409) : undefined)
  await modes.open("/game-modes/5v5")
  await click(button("Thêm chế độ"))
  const dialog = await waitFor(() => document.querySelector('[role="dialog"]'))
  await type(dialog.querySelector("input")!, "3v3")
  await click(button("Tạo bản nháp", dialog))

  assert.equal(
    (await waitFor(() => dialog.querySelector('[role="alert"]'))).textContent,
    "Mã này đã có chế độ khác dùng.",
  )
  assert.equal(dialog.querySelector("input")!.value, "3v3")
})
