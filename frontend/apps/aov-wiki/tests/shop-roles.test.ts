import assert from "node:assert/strict"
import test from "node:test"
import { itemRole, roleVersionChanges, sharedItemName, shopRole } from "../src/lib/shop-roles.ts"

test("a place in one role's list names that role as the hero library does", () => {
  assert.equal(shopRole("assassin")?.label, "Sát thủ")
  assert.equal(shopRole("fighter")?.role, "WARRIOR")
})

test("the support list belongs to the supports who play as mages", () => {
  assert.equal(shopRole("support")?.label, "Trợ thủ phép")
  assert.equal(shopRole("support")?.english, "Mage support")
})

test("a place every hero finds, or a list without a known role, has no role", () => {
  assert.equal(shopRole(null), undefined)
  assert.equal(shopRole("summer-event"), undefined)
})

test("the versions of one item go by the words their names share", () => {
  assert.equal(sharedItemName(["Thánh quang sát thể", "Thánh quang đấu thể", "Thánh quang xạ thể"]), "Thánh quang")
  assert.equal(sharedItemName(["Light Badge", "light badge (support)"]), "Light Badge")
})

test("versions whose names share no word go by the first name", () => {
  assert.equal(sharedItemName(["Khiên", "Giáp"]), "Khiên")
})

test("versions that changed alike share one tag", () => {
  const changes = roleVersionChanges([["BUFF"], ["BUFF"], ["BUFF"]])
  assert.equal(changes.apart, false)
  assert.deepEqual(changes.shared, ["BUFF"])
})

test("versions that changed apart are counted by kind", () => {
  const changes = roleVersionChanges([["BUFF"], ["NERF"], ["BUFF"]])
  assert.equal(changes.apart, true)
  assert.deepEqual(changes.shared, [])
  assert.deepEqual(
    [...changes.counts],
    [
      ["BUFF", 2],
      ["NERF", 1],
    ],
  )
})

test("one changed version among unchanged ones sets the versions apart", () => {
  const changes = roleVersionChanges([[], ["NERF"], []])
  assert.equal(changes.apart, true)
  assert.deepEqual([...changes.counts], [["NERF", 1]])
})

test("an item sold to one role is that role's version, wherever the shop places it", () => {
  const sold = (...variants: (string | null)[]) => ({
    content: { shopPositions: variants.map((variant) => ({ variant })) },
  })
  assert.equal(itemRole(sold("tank", "tank"))?.role, "TANK")
  assert.equal(itemRole(sold("tank", "mage")), undefined)
  assert.equal(itemRole(sold(null, "tank")), undefined)
  assert.equal(itemRole(sold("earth")), undefined)
  assert.equal(itemRole(sold()), undefined)
})
