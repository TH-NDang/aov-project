import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { test } from "node:test"
import { act } from "react"
import { build, buildsPageTests, capture, hero, picture } from "./fixtures/builds-page"
import { answerConfirm, button, choose, click, confirmDialog, flush, menu, type, waitFor } from "./fixtures/dom"
import { json } from "./fixtures/network"

const builds = buildsPageTests()

const heroes = () => [...document.querySelectorAll<HTMLElement>("[data-entry]")]
const listed = () => heroes().map((link) => link.dataset.entry)
const opened = () => document.querySelector("h1.etp-name")?.textContent
const sets = () => [...document.querySelectorAll<HTMLElement>(".bst-set")]
const names = () => sets().map((set) => set.querySelector("h2")?.textContent)
const setOf = (name: string) => sets().find((set) => set.querySelector("h2")?.textContent === name)!
/** The build whose approve button has the focus. */
const focusedSet = () =>
  document.activeElement?.textContent?.trim() === "Duyệt"
    ? document.activeElement.closest(".bst-set")?.querySelector("h2")?.textContent
    : undefined
const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')]
const option = (name: string) => options().find((entry) => entry.textContent?.startsWith(name))
const toast = () => document.querySelector<HTMLElement>("[data-sonner-toast]")
const itemsOf = (id: string) => builds.build(id).items.map((item) => item.itemId)

/** Picks an item for a slot of the first build shown. */
async function swap(slot: number, name: string) {
  await click(button(`Trang bị ô ${slot}`), `slot ${slot}`)
  await click(await waitFor(() => option(name)), name)
}

/** The bytes of a screenshot, and the name a capture gives them. */
function shot(content: string) {
  const file = new File([content], `${content}.png`, { type: "image/png" })
  return { file, sha256: createHash("sha256").update(content).digest("hex") }
}

async function pick(...files: File[]) {
  const field = document.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(field, "files", { configurable: true, value: files })
  await act(async () => {
    field.dispatchEvent(new window.Event("change", { bubbles: true }))
  })
}

test("a wide page opens the first hero beside the list", async () => {
  const page = await builds.open()

  assert.deepEqual(listed(), ["toro", "krixi", "violet"])
  assert.equal(page.param("hero"), "toro")
  assert.equal(opened(), "Toro")
  assert.deepEqual(names(), ["Bộ 1", "Bộ 2"])
})

test("a phone lists the heroes and opens none by itself", async () => {
  const page = await builds.open("/builds", { phone: true })

  assert.equal(page.param("hero"), null)
  assert.equal(opened(), undefined)
})

test("a hero with a build in review is opened before the others", async () => {
  builds.state.captures[0]!.heroes[1]!.builds[0]!.needsReview = true
  const page = await builds.open()

  assert.equal(page.param("hero"), "krixi")
})

test("coming for what waits lists only the heroes with a build in review, in the capture that has some", async () => {
  builds.state.captures = [
    capture([hero("toro", "Toro", [build("t1", 1)])]),
    capture([hero("krixi", "Krixi", [build("k1", 1)]), hero("yorn", "Yorn", [build("y1", 1, { needsReview: true })])], {
      id: "older",
      capturedAt: "2026-11-26T05:00:00Z",
    }),
  ]
  await builds.open("/builds?show=review")

  assert.deepEqual(listed(), ["yorn"])
})

test("a hero is found by a name without its accents", async () => {
  builds.state.captures[0]!.heroes.push(hero("dieu-thuyen", "Điêu Thuyền", [build("d1", 1)]))
  await builds.open()
  await type(document.querySelector<HTMLInputElement>('input[aria-label="Tìm tướng"]')!, "dieu")

  await waitFor(() => listed().join() === "dieu-thuyen")
})

test("an item picked for a slot is saved at once and can be taken back", async () => {
  await builds.open()
  await swap(1, "Diệt thần cung")
  await waitFor(() => itemsOf("t1")[0] === "bow")
  assert.match(toast()?.textContent ?? "", /Đã đổi trang bị ô 1 của Bộ 1/)

  await click(button("Hoàn tác"), "undo")
  await waitFor(() => itemsOf("t1")[0] === "item-1")
})

test("an item the build holds in another slot trades places", async () => {
  await builds.open()
  await swap(1, "Áo choàng thần Ra")

  await waitFor(() => itemsOf("t1")[0] === "item-3")
  assert.deepEqual(itemsOf("t1").slice(0, 3), ["item-3", "item-2", "item-1"])
})

test("a second pair of boots is not offered beside the one the build holds", async () => {
  await builds.open()
  await click(button("Trang bị ô 1"), "slot 1")
  await waitFor(() => option("Diệt thần cung"))

  await waitFor(() => !option("Giày du mục"))
})

test("two changes made in quick succession both stay", async () => {
  await builds.open()
  await swap(1, "Diệt thần cung")
  await click(button("Phụ trợ: Tốc biến", setOf("Bộ 1")), "spell")
  await click(await waitFor(() => option("Trừng trị")), "smite")

  await waitFor(() => builds.build("t1").spellId === "smite")
  assert.equal(itemsOf("t1")[0], "bow")
})

test("a change the server refuses leaves the build as it was", async () => {
  builds.state.refuse = ({ method }) =>
    method === "PUT" ? json({ code: "CONFLICT", detail: "Bộ này vừa được đổi." }, 409) : undefined
  await builds.open()
  await swap(1, "Diệt thần cung")
  await flush()

  assert.equal(itemsOf("t1")[0], "item-1")
  assert.ok(button("Trang bị ô 1: Đại địa ma nhãn"))
})

test("builds that hold the same are one, and change together", async () => {
  builds.state.captures[0]!.heroes[0]!.builds = [
    build("t1", 1, { contentKey: "same" }),
    build("t2", 2, { spellId: "smite" }),
    build("t3", 3, { contentKey: "same" }),
  ]
  await builds.open()
  assert.deepEqual(names(), ["Bộ 1, 3", "Bộ 2"])

  await swap(1, "Diệt thần cung")
  await waitFor(() => itemsOf("t3")[0] === "bow")
  assert.equal(itemsOf("t1")[0], "bow")
})

test("approving a build goes to the next one that waits, then to the next hero", async () => {
  const [toro, , violet] = builds.state.captures[0]!.heroes
  for (const entry of [...toro!.builds, ...violet!.builds]) entry.needsReview = true
  const page = await builds.open()
  await click(button("Duyệt", setOf("Bộ 1")), "approve")
  await waitFor(() => !builds.build("t1").needsReview)
  await waitFor(() => focusedSet() === "Bộ 2")

  await click(document.activeElement, "approve")
  await waitFor(() => opened() === "Violet")
  assert.equal(page.param("hero"), "violet")
  await waitFor(() => focusedSet() === "Bộ 1")
})

test("approving the last two builds of a hero without waiting goes on to the next hero", async () => {
  const [toro, , violet] = builds.state.captures[0]!.heroes
  for (const entry of [...toro!.builds, ...violet!.builds]) entry.needsReview = true
  await builds.open()
  const [first, second] = sets().map((set) => button("Duyệt", set)!)
  await act(async () => {
    first!.click()
    second!.click()
  })

  await waitFor(() => opened() === "Violet")
})

test("a build with an empty slot says what is missing and cannot be approved", async () => {
  Object.assign(builds.build("t1"), { needsReview: true, items: builds.build("t1").items.slice(0, 5) })
  await builds.open()

  const set = setOf("Bộ 1")
  assert.match(set.textContent ?? "", /Còn thiếu 1 ô trang bị/)
  assert.equal(button("Duyệt", set), undefined)
})

test("a capture whose builds are all reviewed goes to the Wiki", async () => {
  await builds.open()
  await click(button("Đưa lên Wiki"), "publish")
  await answerConfirm("Đưa lên Wiki")

  await waitFor(() => builds.state.captures[0]!.confirmedAt)
  await waitFor(() => /Đang trên Wiki/.test(document.body.textContent ?? ""))
})

test("a capture with builds in review offers to review them instead", async () => {
  builds.build("k1").needsReview = true
  await builds.open("/builds?hero=toro")

  assert.equal(button("Đưa lên Wiki"), undefined)
  await click(button("Duyệt 1 bộ"), "review")
  await waitFor(() => opened() === "Krixi")
})

test("emptying a slot of a capture on the Wiki asks first, because all of it leaves the Wiki", async () => {
  builds.state.captures[0]!.confirmedAt = "2026-12-20T00:00:00Z"
  await builds.open()
  await click(button("Trang bị ô 1"), "slot 1")
  await click(await waitFor(() => button("Bỏ trống")), "empty the slot")
  await answerConfirm("Hủy")
  assert.deepEqual(builds.writes(), [])

  await click(button("Trang bị ô 1"), "slot 1")
  await click(await waitFor(() => button("Bỏ trống")), "empty the slot")
  await answerConfirm("Vẫn đổi")
  await waitFor(() => builds.build("t1").needsReview)
  assert.equal(builds.state.captures[0]!.confirmedAt, null)
})

test("changing an item of a capture on the Wiki asks nothing", async () => {
  builds.state.captures[0]!.confirmedAt = "2026-12-20T00:00:00Z"
  await builds.open()
  await swap(1, "Diệt thần cung")

  await waitFor(() => itemsOf("t1")[0] === "bow")
  assert.equal(confirmDialog(), null)
})

test("a build in review shows the picture it was read from", async () => {
  const { sha256 } = shot("seen")
  Object.assign(builds.build("t1"), { needsReview: true, imageId: sha256 })
  builds.state.stored.add(sha256)
  await builds.open()

  const link = await waitFor(() => setOf("Bộ 1").querySelector<HTMLAnchorElement>("a.bst-crop[href]"))
  assert.equal(link.getAttribute("href"), `https://bucket.test/${sha256}`)
})

test("pictures nobody stored are added for the whole capture, each found by its bytes", async () => {
  const [one, two, stranger] = [shot("one"), shot("two"), shot("other")]
  builds.build("t1").imageId = one.sha256
  builds.build("k1").imageId = two.sha256
  builds.state.captures[0]!.images = [picture(one.sha256), picture(two.sha256)]
  await builds.open()
  assert.equal(button("Ảnh gốc", setOf("Bộ 1")), undefined)

  await menu("Thao tác với lần chụp", "Thêm ảnh gốc")
  await pick(one.file, two.file, stranger.file)

  await waitFor(() => /Đã thêm 2 ảnh/.test(toast()?.textContent ?? ""))
  assert.match(toast()!.textContent!, /1 ảnh không thuộc lần chụp này/)
  assert.deepEqual([...builds.state.stored].sort(), [one.sha256, two.sha256].sort())
  await waitFor(() => button("Ảnh gốc", setOf("Bộ 1")))
})

test("a picture picked for one build takes the place of the one it had", async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "createImageBitmap")
  Object.defineProperty(globalThis, "createImageBitmap", {
    configurable: true,
    value: async () => ({ width: 2400, height: 1080, close() {} }),
  })
  try {
    const { file, sha256 } = shot("newer")
    builds.build("t1").needsReview = true
    await builds.open()
    await click(button("Thêm ảnh gốc", setOf("Bộ 1")), "add a picture")
    await pick(file)

    await waitFor(() => builds.build("t1").imageId === sha256)
    await waitFor(() => /Đã thay ảnh của Bộ 1/.test(toast()?.textContent ?? ""))
  } finally {
    if (before) Object.defineProperty(globalThis, "createImageBitmap", before)
    else Reflect.deleteProperty(globalThis, "createImageBitmap")
  }
})

test("a note is written where it stands", async () => {
  await builds.open()
  await menu("Thao tác với Bộ 1", "Ghi chú")
  const note = await waitFor(() => document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Ghi chú"]'))
  await type(note, "Ô 5 bị che")
  await act(async () => note.blur())

  await waitFor(() => builds.build("t1").note === "Ô 5 bị che")
})

test("another capture is chosen at the head of the page", async () => {
  builds.state.captures.push(
    capture([hero("yorn", "Yorn", [build("y1", 1)])], { id: "older", capturedAt: "2026-11-26T05:00:00Z" }),
  )
  await builds.open()
  const picker = document.querySelector<HTMLSelectElement>('select[aria-label="Lần chụp"]')!
  await choose(picker, "older")

  await waitFor(() => listed().join() === "yorn")
  await waitFor(() => opened() === "Yorn")
})

/** Newer captures of other regions than the one of Vietnam the page starts with. */
const elsewhere = () => [
  capture([hero("toro", "Toro", [build("i1", 1)])], { id: "id", regionCode: "ID", capturedAt: "2026-12-24T10:00:00Z" }),
  capture([hero("krixi", "Krixi", [build("h1", 1)]), hero("toro", "Toro", [build("h2", 3)])], {
    id: "th",
    regionCode: "TH",
    capturedAt: "2026-12-24T09:00:00Z",
  }),
]
const regionTabs = () => [...document.querySelectorAll<HTMLElement>('[aria-label="Khu vực"] button')]
const pressedRegion = () => regionTabs().find((tab) => tab.ariaPressed === "true")?.textContent

test("each region with a capture has a tab, and Vietnam is read first", async () => {
  builds.state.captures.unshift(...elsewhere())
  await builds.open()

  assert.deepEqual(
    regionTabs().map((tab) => tab.textContent),
    ["Việt Nam", "Thái Lan", "Indonesia"],
  )
  assert.equal(pressedRegion(), "Việt Nam")
  assert.deepEqual(listed(), ["toro", "krixi", "violet"])
  assert.equal(document.querySelector('select[aria-label="Lần chụp"]'), null)
})

test("another region shows its own builds of the same hero", async () => {
  builds.state.captures.unshift(...elsewhere())
  const page = await builds.open("/builds?hero=toro")
  await click(button("Thái Lan"), "Thailand")

  await waitFor(() => names().join() === "Bộ 3")
  assert.equal(opened(), "Toro")
  assert.equal(page.param("capture"), "th")
  assert.match(document.querySelector(".etp-head")?.textContent ?? "", /Thái Lan/)
})

test("a hero goes by the Wiki's name where the game writes another, and is found by both", async () => {
  builds.state.wikiNames = [["toro", "Toro"]]
  builds.state.captures = [
    capture([hero("toro", "牛魔王", [build("t1", 1)]), hero("newcomer", "新英雄", [build("n1", 1)])], {
      regionCode: "TW",
    }),
  ]
  await builds.open()

  await waitFor(() => opened() === "Toro")
  assert.deepEqual(
    heroes().map((link) => link.textContent),
    ["Toro", "新英雄"],
  )
  assert.match(document.querySelector(".etp-head")?.textContent ?? "", /Trong game: 牛魔王/)
  for (const word of ["tor", "牛魔"]) {
    await type(document.querySelector<HTMLInputElement>('input[aria-label="Tìm tướng"]')!, word)
    await waitFor(() => listed().join() === "toro")
  }
})

test("a hero the game recommends nothing for says so", async () => {
  builds.state.captures[0]!.heroes[0] = hero("toro", "Toro", [], { result: "NO_BUILDS" })
  await builds.open()

  assert.match(document.querySelector(".etp-body")?.textContent ?? "", /Game không có bộ đề cử/)
})

test("a reader sees each piece's card and has nothing to change", async () => {
  await builds.open("/builds", { readOnly: true })

  assert.ok(await waitFor(() => button("Đại địa ma nhãn", setOf("Bộ 1"))))
  assert.equal(button("Trang bị ô 1"), undefined)
  assert.equal(button("Thao tác với Bộ 1"), undefined)
  assert.equal(button("Đưa lên Wiki")?.disabled, true)
})
