import assert from "node:assert/strict"
import test from "node:test"
import { shelvedByUpdate, updatedShop, type ShopPlace } from "../src/lib/patch-shop.ts"

const at = (categoryCode: string, column: number, row: number, variant: string | null = null): ShopPlace => ({
  categoryCode,
  column,
  row,
  variant,
})
const ORDER = ["cong", "phep", "thu"]
const sold = [
  { id: "book", places: [at("phep", 0, 0)] },
  { id: "ring", places: [at("phep", 0, 1)] },
  { id: "necklace", places: [at("phep", 0, 2)] },
  { id: "tome", places: [at("phep", 0, 3)] },
  { id: "band", places: [at("phep", 0, 4)] },
  { id: "staff", places: [at("phep", 2, 0)] },
  { id: "sword", places: [at("cong", 0, 0)] },
]

test("a new item stands at its recorded row and the items below it move down", () => {
  const [group] = updatedShop(sold, [{ id: "gem", kind: "ADDED", places: [at("phep", 0, 1)] }], ORDER)

  assert.deepEqual(group?.columns[0], [["book"], ["gem"], ["ring"], ["necklace"], ["tome"], ["band"]])
  assert.deepEqual(group?.added, ["gem"])
})

test("a removed item leaves no gap, and an item the update moves stands at its new row", () => {
  const [group] = updatedShop(
    sold,
    [
      { id: "necklace", kind: "REMOVED" },
      { id: "gem", kind: "ADDED", places: [at("phep", 0, 3)] },
      { id: "tome", kind: "BALANCE", places: [at("phep", 0, 4)] },
      { id: "ring", kind: "BALANCE", places: [at("phep", 0, 1)] },
    ],
    ORDER,
  )

  assert.deepEqual(group?.columns[0], [["book"], ["ring"], ["band"], ["gem"], ["tome"]])
})

test("items that each role sees at one place share its cell", () => {
  const [group] = updatedShop(
    sold,
    [
      { id: "mage-badge", kind: "ADDED", places: [at("phep", 2, 0, "mage")] },
      { id: "support-badge", kind: "ADDED", places: [at("phep", 2, 0, "support")] },
    ],
    ORDER,
  )

  assert.deepEqual(group?.columns, [
    [["book"], ["ring"], ["necklace"], ["tome"], ["band"]],
    [],
    [["mage-badge", "support-badge"], ["staff"]],
  ])
})

test("only the groups that gain an item come back, in the shop's order", () => {
  const changes = [
    { id: "gem", kind: "ADDED", places: [at("phep", 0, 0)] },
    { id: "spear", kind: "ADDED", places: [at("cong", 0, 1)] },
    { id: "unplaced", kind: "ADDED" },
    { id: "staff", kind: "BALANCE" },
  ]

  assert.deepEqual(
    updatedShop(sold, changes, ORDER).map((group) => group.category),
    ["cong", "phep"],
  )
})

test("a new item recorded past the end of its column closes it", () => {
  const [group] = updatedShop(sold, [{ id: "spear", kind: "ADDED", places: [at("cong", 0, 9)] }], ORDER)

  assert.deepEqual(group?.columns[0], [["sword"], ["spear"]])
})

test("the items of an update stand at the rows its shop shows, whatever row their last record names", () => {
  const item = (id: string, ...places: ShopPlace[]) => ({ id, content: { shopPositions: places } })
  const today = sold.map(({ id, places }) => item(id, ...places))
  const updated = [
    ...today.filter(({ id }) => id !== "necklace"),
    item("gem", at("phep", 0, 1)),
    item("mage-badge", at("phep", 2, 0, "mage")),
    item("support-badge", at("phep", 2, 0, "support")),
  ]

  const rows = shelvedByUpdate(updated, today, ORDER).map(({ id, content }) => [
    id,
    ...content.shopPositions.map(({ row, variant }) => (variant ? `${row} ${variant}` : row)),
  ])

  assert.deepEqual(rows, [
    ["book", 0],
    ["ring", 2],
    ["tome", 3],
    ["band", 4],
    ["staff", 1],
    ["sword", 0],
    ["gem", 1],
    ["mage-badge", "0 mage"],
    ["support-badge", "0 support"],
  ])
})
