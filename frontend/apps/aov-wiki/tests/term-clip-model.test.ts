import test from "node:test"
import assert from "node:assert/strict"
import { clipPace, clipsByTerm, driftFix, readClip } from "../src/features/terms/term-clip-model.ts"
import type { TermClip } from "../src/features/terms/term-clips-api.ts"

const file = (extension: string, size?: { width: number; height: number }) => ({
  assetId: extension,
  semanticType: "TERM_CLIP",
  currentVersion: { versionId: "1", url: `https://img.example/a/1.${extension}`, ...size },
})

const clip = (change: Partial<TermClip> = {}): TermClip => ({
  referenceKey: "attack-speed",
  video: file("mp4", { width: 1600, height: 500 }),
  still: file("webp", { width: 1600, height: 500 }),
  speed: 1,
  captions: [
    { locale: "vi-VN", sides: [{ title: "Vietnamese", value: "7" }] },
    { locale: "en-US", sides: [{ title: "English", value: "7" }] },
  ],
  ...change,
})

test("a clip is read in the reader's language, and in English when it has no caption in theirs", () => {
  assert.equal(readClip(clip(), "vi-VN")?.sides[0]?.title, "Vietnamese")
  assert.equal(readClip(clip(), "th-TH")?.sides[0]?.title, "English")
})

test("a clip that cannot be drawn is left out, so its card keeps the explanation alone", () => {
  assert.equal(readClip(undefined, "vi-VN"), undefined)
  assert.equal(readClip(clip({ still: file("webp") }), "vi-VN"), undefined)
  assert.equal(readClip(clip({ video: { assetId: "gone", semanticType: "TERM_CLIP" } }), "vi-VN"), undefined)
  assert.equal(readClip(clip({ captions: [] }), "vi-VN"), undefined)

  const byTerm = clipsByTerm([clip(), clip({ referenceKey: "armor", captions: [] })], "vi-VN")
  assert.deepEqual([...byTerm.keys()], ["attack-speed"])
  assert.equal(clipsByTerm(undefined, "vi-VN").size, 0)
})

test("a clip says when it does not run at the game's speed", () => {
  assert.equal(clipPace(4), "fast")
  assert.equal(clipPace(0.6), "slow")
  assert.equal(clipPace(1), undefined)
})

test("the second picture follows the first only once they run apart", () => {
  assert.equal(driftFix(2, 1.95, 5), undefined)
  assert.equal(driftFix(2, 1.7, 5), 2)
  // One has begun its next turn and the other is about to: they are at the same moment.
  assert.equal(driftFix(0.01, 4.98, 5), undefined)
  assert.equal(driftFix(0.4, 4.98, 5), 0.4)
})
