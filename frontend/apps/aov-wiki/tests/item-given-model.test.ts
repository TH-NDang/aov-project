import assert from "node:assert/strict"
import test from "node:test"
import { givenStats } from "../src/features/warehouse/items/item-given-model.ts"
import { itemReaderContent } from "@aov/ui/lib/item-description"

test("each kind of stat is told once, an item's own figure before what an effect gives at times", () => {
  const reading = itemReaderContent(
    {
      stats: [{ key: "max-health", value: 1200, unit: null }],
      effects: [
        {
          key: "nguyen-luc",
          activation: "PASSIVE",
          grants: [
            { stat: "armor", value: 32, maxValue: 60, unit: null, growth: "LEVEL" },
            { stat: "max-health", value: 400, maxValue: 820, unit: null, growth: "LEVEL" },
          ],
        },
      ],
    } as Parameters<typeof itemReaderContent>[0],
    { description: "+1200 Máu tối đa\nNguyên lực: Tăng 32-60 giáp." },
  )
  assert.deepEqual(
    givenStats(reading).map(({ filter, amount, always }) => [filter.key, amount, always]),
    [
      ["health", "+1200", true],
      ["armor", "+32–60", false],
    ],
  )
})
