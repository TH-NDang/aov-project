import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { button, click, waitFor } from "./fixtures/dom"
import { item, itemChange, patchPageTests, TEST_BUILD } from "./fixtures/patch-page"

const patch = patchPageTests()
const attack = (value: number) => ({ stats: [{ key: "physical-attack", value, unit: null }] })
const text = (description: string) => ({ translations: [{ locale: "vi-VN", name: "Kiếm dài", description }] })

const sword = item("sword", "Kiếm dài", { ...attack(20), ...text("+20 Công vật lý\n\nĐòn đánh gây thêm 10.") })
const swordInTest = item(
  "sword",
  "Kiếm dài",
  { price: 310, ...attack(35), ...text("+35 Công vật lý\nĐòn đánh gây thêm 15.") },
  "test",
)
const bow = item("bow", "Cung lớn")

// The next patch is on the test server: it changes the sword, brings a hammer and takes the bow out.
beforeEach(() => {
  patch.state.patches = [TEST_BUILD]
  patch.state.played = [sword, bow]
  patch.state.shop = [
    swordInTest,
    bow,
    item("hammer", "Búa thử", { price: 900, components: [{ itemId: "sword", quantity: 2 }] }, "test"),
  ]
  patch.state.items = [
    itemChange({ patchVariantId: "test", kinds: ["BALANCE"] }),
    itemChange({ id: "added", ownerId: "hammer", patchVariantId: "test", kinds: ["ADDED"] }),
    itemChange({ id: "removed", ownerId: "bow", patchVariantId: "test", kinds: ["REMOVED"] }),
  ]
})

const ADDRESS = "/game-configuration?patch=test&tab=compare"
const verdict = () => document.querySelector<HTMLElement>('[aria-label="Bản chính trên Wiki"]')
const entries = () =>
  [...document.querySelectorAll(".pcm-table tbody")].map((body) => ({
    name: body.querySelector("a")?.textContent,
    rows: [...body.querySelectorAll("tr")]
      .slice(1)
      .map((row) => [...row.children].map((cell) => cell.textContent))
      .filter((row) => row.length === 3),
  }))

test("each entry the test touches reads as players have it and as the test has it", async () => {
  await patch.open("/game-configuration?patch=test")
  await click(button("So với bản chính"), "compare")

  await waitFor(() => entries().length === 3, "The entries are compared")
  assert.deepEqual(entries(), [
    {
      name: "Búa thử",
      rows: [
        ["Giá", "—Không có", "900"],
        ["Công thức", "—Không có", "Kiếm dài + Kiếm dài"],
      ],
    },
    {
      name: "Kiếm dài",
      rows: [
        ["Giá", "250", "310"],
        ["Công vật lý", "20", "35"],
      ],
    },
    { name: "Cung lớn", rows: [["Trong game", "Có", "Đã gỡ"]] },
  ])
  const words = document.querySelector(".pcm-words")!
  assert.match(words.textContent!, /Đòn đánh gây thêm 10\.15\./)
  assert.doesNotMatch(words.textContent!, /Công vật lý/)
})

test("the official version is read as a visitor of the Wiki gets it, and again when asked", async () => {
  await patch.open(ADDRESS)

  assert.match((await waitFor(verdict)).textContent!, /Bản chính không lấy số thử nghiệm nào.*Đọc 3 mục/)

  patch.state.played = [swordInTest, bow]
  patch.state.heroes = [{ id: "oswin", name: "Oswin", revisionId: "oswin-test" }]
  await click(button("Đọc lại"), "read again")

  await waitFor(() => /2 mục của bản chính đang lấy số thử nghiệm/.test(verdict()?.textContent ?? ""))
  assert.deepEqual(
    [...verdict()!.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href")]),
    [
      ["Oswin", "/hero/oswin"],
      ["Kiếm dài", "/items?item=sword"],
    ],
  )
})

test("a patch players already have is not compared", async () => {
  await patch.open("/game-configuration?patch=new&tab=compare")

  assert.equal(button("So với bản chính"), undefined)
  assert.equal(document.querySelector('[role="dialog"]'), null)
})
