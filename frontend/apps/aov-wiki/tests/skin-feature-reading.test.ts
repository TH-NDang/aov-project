import assert from "node:assert/strict"
import { test } from "node:test"
import { skinFeatureReading } from "../src/lib/skin-feature-reading.ts"

const features = {
  region: "VN",
  skins: [
    { skinKey: "tel-annas-meo-sieu-dang-yeu-1", lines: [{ kind: "SKILL", text: "Hiệu ứng chiêu tuyệt vời" }] },
    { skinKey: "tel-annas-co-giao-1", lines: [] },
    { skinKey: "krixi-than-thoai-hy-lap-1", lines: [{ kind: "LOOK", text: "Bảo Bình trí tuệ" }], almostNone: true },
    {
      skinKey: "arthur-daoist-1",
      lines: [
        { kind: "LOOK", text: "Thầy trừ tà nhân hậu kiên cường", translatedFrom: "善良堅毅的捉鬼師" },
        { text: "Trang phục Quán quân 2019" },
      ],
    },
  ],
}

test("a skin with lines is read with them", () => {
  assert.deepEqual(skinFeatureReading(features, "tel-annas-meo-sieu-dang-yeu-1"), {
    state: "listed",
    lines: [{ kind: "SKILL", text: "Hiệu ứng chiêu tuyệt vời" }],
    almostNone: false,
    translatedFrom: [],
  })
})

test("a skin marked as having almost no effects is read with the mark and its lines", () => {
  assert.deepEqual(skinFeatureReading(features, "krixi-than-thoai-hy-lap-1"), {
    state: "listed",
    lines: [{ kind: "LOOK", text: "Bảo Bình trí tuệ" }],
    almostNone: true,
    translatedFrom: [],
  })
})

test("lines the Wiki translated itself are read with the game's words", () => {
  const reading = skinFeatureReading(features, "arthur-daoist-1")
  assert.equal(reading.state, "listed")
  assert.deepEqual(reading.state === "listed" && reading.translatedFrom, ["善良堅毅的捉鬼師"])
})

test("a skin the game shows without a panel differs from one nobody has recorded", () => {
  assert.deepEqual(skinFeatureReading(features, "tel-annas-co-giao-1"), { state: "none" })
  assert.deepEqual(skinFeatureReading(features, "tel-annas-moi-1"), { state: "unrecorded" })
})
