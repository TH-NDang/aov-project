import assert from "node:assert/strict"
import test from "node:test"
import { sharedItemName, shopRole } from "../src/lib/shop-roles.ts"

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
