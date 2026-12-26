import assert from "node:assert/strict"
import test from "node:test"
import { recipeTree, type RecipeItem } from "../src/features/warehouse/items/item-recipe-model.ts"

const item = (id: string, price: number | null, parts: Record<string, number> = {}): RecipeItem => ({
  id,
  content: { price, components: Object.entries(parts).map(([itemId, quantity]) => ({ itemId, quantity })) },
})
const shop = (...items: RecipeItem[]) => new Map(items.map((entry) => [entry.id, entry]))

test("a part needed twice stands twice, and each part takes the room of the parts at its foot", () => {
  const star = item("star", 750, { dagger: 2 })
  const bow = item("bow", 2980, { star: 1, glove: 1 })
  const { parts, fee } = recipeTree(bow, shop(star, bow, item("dagger", 290), item("glove", 300)))
  assert.deepEqual(
    parts.map(({ item, leaves, parts }) => [item?.id, leaves, parts.map((part) => part.item?.id)]),
    [
      ["star", 2, ["dagger", "dagger"]],
      ["glove", 1, []],
    ],
  )
  assert.equal(fee, 2980 - 750 - 300)
})

test("the fee is left out where a part has no price, is not on record, or costs more than the item", () => {
  const fee = (parts: Record<string, number>) => {
    const whole = item("whole", 500, parts)
    return recipeTree(whole, shop(whole, item("free", null), item("dear", 900))).fee
  }
  assert.equal(fee({ free: 1 }), null)
  assert.equal(fee({ gone: 1 }), null)
  assert.equal(fee({ dear: 1 }), null)
  assert.equal(fee({}), null)
})

test("a recipe that runs in a circle by a slip in the data still ends", () => {
  const a = item("a", 100, { b: 1 })
  const b = item("b", 100, { a: 1 })
  assert.equal(recipeTree(a, shop(a, b)).parts[0].parts[0].parts[0].parts.length, 0)
})
