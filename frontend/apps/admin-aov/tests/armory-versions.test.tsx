import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { armoryPageTests, entry, item, TEST_BUILD } from "./fixtures/armory-page"
import { button, choose, click, type, waitFor } from "./fixtures/dom"

const armory = armoryPageTests()

const attack = (value: number) => [{ key: "physical-attack", value, unit: null }]
const ahead = { effectiveFromPatchVariantId: TEST_BUILD.id }
const change = (ownerId: string, kind: "ADDED" | "BALANCE" | "REMOVED", summary: string) => ({
  id: `change-${ownerId}`,
  domain: "ITEM" as const,
  ownerId,
  patchVariantId: TEST_BUILD.id,
  kinds: [kind],
  summary,
  actualLocale: "vi-VN",
})
// The next patch is on the test server: it changes the sword, brings a hammer and takes the bow out.
beforeEach(() => {
  armory.state.patches.unshift(TEST_BUILD)
  armory.state.entries.items.push(
    entry("sword", item("Kiếm dài", { price: 310, stats: attack(35) }), { id: "sword-test", revisionNo: 2, ...ahead }),
    entry("hammer", item("Búa thử", { price: 900 }), ahead),
  )
  armory.state.changes = [
    change("sword", "BALANCE", "Giá 250 thành 310"),
    change("hammer", "ADDED", "Món mới"),
    change("bow", "REMOVED", "Bỏ khỏi cửa hàng"),
  ]
})

const linkOf = (id: string) => document.querySelector<HTMLElement>(`[data-entry="${id}"]`)
const listed = () => [...document.querySelectorAll<HTMLElement>("[data-entry]")].map((link) => link.dataset.entry)
const groups = () => [...document.querySelectorAll(".arm-group h2")].map((title) => title.textContent)
const text = () => document.querySelector(".etp-body")!.textContent!
const strip = () => document.querySelector(".cms-strip")
const tab = (name: string) =>
  [...document.querySelectorAll(".lsc-row button")].find((node) => node.textContent?.startsWith(name))
const labelled = (label: string) =>
  [...document.querySelectorAll("label")].find((node) => node.textContent?.trim().startsWith(label))!
    .control as HTMLInputElement
const struck = () => [...document.querySelectorAll(".etp-body s")].map((node) => node.textContent)

test("an entry opens as players have it now", async () => {
  await armory.open("/items?item=sword")

  assert.match(text(), /250/)
  assert.doesNotMatch(text(), /310|35/)
})

test("what the test server removes is still filed in the shop", async () => {
  await armory.open()

  assert.deepEqual(groups(), ["Công", "Thủ", "Chỉ có ở bản thử nghiệm"])
  assert.deepEqual(listed(), ["board", "bow", "sword", "shield", "hammer"])
})

test("the test server has a part of the list, filed by what it does to each entry", async () => {
  await armory.open()

  await click(tab("Thử nghiệm"), "the test server")

  assert.deepEqual(groups(), ["Mới", "Cân bằng", "Đã gỡ"])
  assert.deepEqual(listed(), ["board", "hammer", "sword", "bow"])
  assert.match(linkOf("sword")!.textContent!, /Giá 250 thành 310/)
})

test("an entry opened from that part shows the new figures beside the old ones", async () => {
  const page = await armory.open("/items?list=coming")

  await click(linkOf("sword"), "the sword")

  assert.equal(page.param("patch"), "test")
  assert.match(text(), /310/)
  assert.deepEqual(struck(), ["250", "+20"])
})

test("the version players have is one press away from the one on the test server", async () => {
  const page = await armory.open("/items?item=sword&patch=test")

  await click(button("Đang chơi"), "the version in play")

  assert.equal(page.param("patch"), null)
  assert.doesNotMatch(text(), /310/)
})

test("the two versions can be compared line by line", async () => {
  await armory.open("/items?item=sword")

  await click(button("So hai bản"), "compare")

  const changes = await waitFor(() => document.querySelector('[role="dialog"]'), "The changes open")
  assert.match(changes.textContent!, /Giá.*250.*310/)
})

test("an entry that only the test server has says so", async () => {
  await armory.open("/items?item=hammer")

  assert.match(strip()!.textContent!, /Chỉ có ở bản thử nghiệm.*Món mới/)
  assert.equal(button("So hai bản"), undefined)
})

test("while one version is edited the other is only read", async () => {
  armory.state.entries.items.push(
    entry("sword", item("Kiếm dài", { price: 320 }), { id: "sword-3", revisionNo: 3, state: "DRAFT", ...ahead }),
  )
  await armory.open("/items?item=sword")

  assert.match(strip()!.textContent!, /Đang sửa ở bản thử nghiệm/)
  assert.equal(document.querySelector('[aria-label="Sửa phân loại"]'), null)
})

test("an edit saved for the next patch opens the version it went to", async () => {
  armory.state.entries.items = armory.state.entries.items.filter(({ revision }) => revision.id !== "shield-2")
  const page = await armory.open("/items?item=shield")
  await click(document.querySelector('[aria-label="Sửa phân loại"]'), "the pencil of the facts")
  await type(labelled("Giá (vàng)"), "444")

  await choose(document.querySelector<HTMLSelectElement>('[aria-label="Lý do thay đổi"]')!, "GAME_PATCH:test")
  await click(button("Lưu nháp"), "save")
  await waitFor(() => page.param("patch") === "test", "The version of the next patch opens")

  assert.match(text(), /444/)
  assert.deepEqual(struck(), ["250"])
})

test("without a later patch every entry has one version", async () => {
  armory.state.patches.shift()
  armory.state.entries.items = armory.state.entries.items.filter(({ revision }) => !revision.id.startsWith("hammer"))
  armory.state.changes = []
  await armory.open("/items?item=bow")

  assert.equal(tab("Thử nghiệm"), undefined)
  assert.equal(strip(), null)
})
