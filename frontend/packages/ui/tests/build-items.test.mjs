import assert from "node:assert/strict"
import { test } from "node:test"
import { fitBuildSlots, itemChoices, itemFits, onePerBuild } from "../src/lib/build-items.ts"

const boots = (id) => ({ id, group: "toc-chay" })
const jungle = (id) => ({ id, group: "di-rung" })
const support = (id) => ({ id, group: "phu-tro" })
const attack = (id) => ({ id, group: "cong" })

test("boots, the jungle item and the support item are held one each", () => {
  assert.deepEqual(["toc-chay", "di-rung", "phu-tro", "cong", null].map(onePerBuild), [true, true, true, false, false])
})

test("a second pair of boots does not fit beside the first", () => {
  assert.equal(itemFits([boots("a"), attack("b")], boots("c")), false)
})

test("an item of another group fits beside boots", () => {
  assert.equal(itemFits([boots("a")], jungle("b")), true)
})

test("an item may be held twice when its group allows it", () => {
  assert.equal(itemFits([attack("book")], attack("book")), true)
})

test("a picker hides only the groups already held", () => {
  const pool = [boots("x"), jungle("y"), support("z"), attack("w")]
  const offered = itemChoices(pool, [jungle("held"), null]).map((item) => item.id)
  assert.deepEqual(offered, ["x", "z", "w"])
})

test("slots read from a link keep the first item of a held group and empty the next", () => {
  const slots = fitBuildSlots([boots("a"), null, support("b"), boots("c"), support("d"), attack("e")])
  assert.deepEqual(
    slots.map((item) => item?.id ?? null),
    ["a", null, "b", null, null, "e"],
  )
})
