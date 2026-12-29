import assert from "node:assert/strict"
import { test } from "node:test"
import { videoPath } from "../src/lib/video-paths.ts"

test("a long video opens its own page", () => {
  assert.equal(videoPath({ id: "abc-_1", form: "VIDEO" }), "/videos/abc-_1")
  assert.equal(videoPath({ id: "abc", form: "VIDEO" }, { about: "hero:h1" }), "/videos/abc")
})

test("a Short opens in the list it stood in", () => {
  assert.equal(videoPath({ id: "abc", form: "SHORT" }), "/shorts/abc")
  assert.equal(videoPath({ id: "abc", form: "SHORT" }, { about: "hero:h1" }), "/shorts/abc?about=hero%3Ah1")
  assert.equal(videoPath({ id: "abc", form: "SHORT" }, { channel: "garena-rov" }), "/shorts/abc?channel=garena-rov")
})
