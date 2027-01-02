import assert from "node:assert/strict"
import { test } from "node:test"
import {
  SKIN_FEATURE_KINDS,
  SKIN_FEATURE_VIEW_BOX,
  skinFeaturePath,
  skinFeatureTier,
} from "../src/lib/skin-features.ts"

test("every glyph is plain path data inside the shared box", () => {
  const [x, y, width, height] = SKIN_FEATURE_VIEW_BOX.split(" ").map(Number)
  for (const kind of SKIN_FEATURE_KINDS) {
    const d = skinFeaturePath(kind)
    assert.match(d, /^M[-\d. MLQCZ]+Z$/, `${kind}: only absolute moves, lines, curves and closes`)
    const numbers = d.match(/-?\d+(\.\d+)?/g).map(Number)
    assert.equal(numbers.length % 2, 0, kind)
    // Curve handles may reach a little past the outline; the outline itself stays in the box.
    for (let i = 0; i < numbers.length; i += 2) {
      assert.ok(numbers[i] >= x - 1 && numbers[i] <= x + width + 1, `${kind}: x ${numbers[i]} outside the box`)
      assert.ok(
        numbers[i + 1] >= y - 1 && numbers[i + 1] <= y + height + 1,
        `${kind}: y ${numbers[i + 1]} outside the box`,
      )
    }
  }
})

test("the game's gold and blue-to-pink glyphs are the special and exclusive ones", () => {
  const byTier = (tier) => SKIN_FEATURE_KINDS.filter((kind) => skinFeatureTier(kind) === tier).sort()
  assert.deepEqual(byTier("special"), ["ace", "burst", "look", "pose", "shades", "star"])
  assert.deepEqual(byTier("exclusive"), ["monster", "wings"])
  assert.equal(skinFeatureTier("skill"), "plain")
})
