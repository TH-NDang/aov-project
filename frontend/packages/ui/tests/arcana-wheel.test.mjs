import assert from "node:assert/strict"
import test from "node:test"
import { arcanaSectorCenter, arcanaSlotPlace } from "../src/lib/arcana-wheel.ts"

const round = ({ x, y }) => ({ x: Math.round(x), y: Math.round(y) })

test("each colour holds a third of the wheel, red at the top, purple at the lower right, green at the lower left", () => {
  assert.deepEqual(round(arcanaSectorCenter("RED")), { x: 50, y: 15 })
  assert.ok(arcanaSectorCenter("PURPLE").x > 50 && arcanaSectorCenter("PURPLE").y > 50)
  assert.ok(arcanaSectorCenter("GREEN").x < 50 && arcanaSectorCenter("GREEN").y > 50)
})

test("a colour fills six slots of the outer ring clockwise, then four of the inner one", () => {
  const distance = (place) => Math.round(Math.hypot(place.x - 50, place.y - 50))
  const red = Array.from({ length: 10 }, (_, index) => arcanaSlotPlace("RED", index))
  assert.deepEqual(red.map(distance), [43, 43, 43, 43, 43, 43, 28, 28, 28, 28])
  assert.ok(red[0].x < red[5].x, "the outer run goes from left to right over the top")
  assert.ok(red[6].x < red[9].x, "the inner run too")
})
