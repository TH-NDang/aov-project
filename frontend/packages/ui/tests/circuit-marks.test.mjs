import assert from "node:assert/strict"
import { test } from "node:test"
import {
  CIRCUIT_MARK_IDS,
  circuitMarkFill,
  circuitMarkOf,
  circuitMarks,
  eventMarkOf,
} from "../src/lib/circuit-marks.ts"

test("every circuit page with a mark finds it by its code", () => {
  assert.equal(circuitMarkOf("dau-truong-danh-vong"), "aog")
  assert.equal(circuitMarkOf("garena-challenger-series-2"), "gcs")
  assert.equal(circuitMarkOf("rov-thailand-esports-premier-league"), "tepl")
  assert.equal(circuitMarkOf("some-new-circuit"), undefined)
  assert.equal(circuitMarkOf(null), undefined)
})

test("an event takes the mark of its circuit, and one outside any circuit finds its own by its code", () => {
  assert.equal(eventMarkOf("dau-truong-danh-vong", "arena-of-glory-spring-2027"), "aog")
  assert.equal(eventMarkOf(null, "kwc-2027"), "kwc")
  assert.equal(eventMarkOf(undefined, "kws-4"), "kws")
  assert.equal(eventMarkOf(null, "sea-games-2027"), "sea")
  assert.equal(eventMarkOf("some-new-circuit", "some-cup-2027"), undefined)
  assert.equal(eventMarkOf(null, null), undefined)
})

test("each mark is plain path data inside its own box", () => {
  for (const id of CIRCUIT_MARK_IDS) {
    const shape = circuitMarks[id]
    const [x, y, width, height] = shape.viewBox.split(" ").map(Number)
    assert.deepEqual([x, y], [0, 0], id)
    assert.ok(width > 0 && height > 0, id)
    assert.ok(shape.parts.length > 0, id)
    for (const part of shape.parts) {
      assert.match(part.d, /^M[-\d. MLCZ]+Z$/, `${id}: only absolute moves, lines, curves and closes`)
      const numbers = part.d.match(/-?\d+(\.\d+)?/g).map(Number)
      assert.equal(numbers.length % 2, 0, id)
      for (let i = 0; i < numbers.length; i += 2) {
        // Curve handles may reach a little past the outline; the outline itself stays in the box.
        assert.ok(numbers[i] >= -3 && numbers[i] <= width + 3, `${id}: x ${numbers[i]} outside 0..${width}`)
        assert.ok(
          numbers[i + 1] >= -3 && numbers[i + 1] <= height + 3,
          `${id}: y ${numbers[i + 1]} outside 0..${height}`,
        )
      }
    }
  }
})

test("a mark takes the text colour unless a tone is set", () => {
  assert.equal(circuitMarkFill({ d: "" }), "var(--circuit-mark-primary, currentColor)")
  assert.equal(
    circuitMarkFill({ d: "", tone: "secondary" }),
    "var(--circuit-mark-secondary, var(--circuit-mark-primary, currentColor))",
  )
})

test("only two-colour marks have a second part, and their brand colours name both", () => {
  for (const id of CIRCUIT_MARK_IDS) {
    const shape = circuitMarks[id]
    const secondary = shape.parts.some((part) => part.tone === "secondary")
    if (secondary && shape.colors) assert.ok(shape.colors.secondary, id)
  }
  assert.deepEqual(
    CIRCUIT_MARK_IDS.filter((id) => circuitMarks[id].parts.some((part) => part.tone === "secondary")).sort(),
    ["gcs", "tepl"],
  )
})
