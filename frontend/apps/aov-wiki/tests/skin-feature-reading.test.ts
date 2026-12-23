import assert from "node:assert/strict"
import { test } from "node:test"
import { skinFeatureReading } from "../src/lib/skin-feature-reading.ts"

const features = {
  region: "VN",
  skins: [
    { skinKey: "tel-annas-meo-sieu-dang-yeu-1", lines: [{ kind: "SKILL", text: "Hiệu ứng chiêu tuyệt vời" }] },
    { skinKey: "tel-annas-co-giao-1", lines: [] },
  ],
}

test("a skin with lines is read with them", () => {
  assert.deepEqual(skinFeatureReading(features, "tel-annas-meo-sieu-dang-yeu-1"), {
    state: "listed",
    lines: [{ kind: "SKILL", text: "Hiệu ứng chiêu tuyệt vời" }],
  })
})

test("a skin the game shows without a panel differs from one nobody has recorded", () => {
  assert.deepEqual(skinFeatureReading(features, "tel-annas-co-giao-1"), { state: "none" })
  assert.deepEqual(skinFeatureReading(features, "tel-annas-moi-1"), { state: "unrecorded" })
})
