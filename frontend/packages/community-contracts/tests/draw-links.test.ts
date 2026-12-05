import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionDraw } from "../src/competition.ts"
import { clockSeconds, drawOfRound, drawRound, secondsClock, videoStart, withVideoStart } from "../src/draw-links.ts"

const draw = (patch: Partial<CompetitionDraw>): CompetitionDraw => ({ url: "https://youtu.be/x", ...patch })

test("a draw's round is the one it names, else the number its short name ends with", () => {
  assert.equal(drawRound(draw({ round: 3, label: "Lượt 2" })), 3)
  assert.equal(drawRound(draw({ label: "Lượt 2" })), 2)
  assert.equal(drawRound(draw({ label: "Round 12" })), 12)
  assert.equal(drawRound(draw({ label: "Vòng Swiss" })), null)
  assert.equal(drawRound(draw({})), null)
})

test("the draw of a round is found by stage and round, the newest first", () => {
  const draws = [
    draw({ stageCode: "SWISS", label: "Lượt 1", heldOn: "2026-11-25" }),
    draw({ stageCode: "SWISS", round: 2, heldOn: "2026-12-04", url: "https://youtu.be/new" }),
    draw({ stageCode: "SWISS", label: "Lượt 2", heldOn: "2026-12-03" }),
    draw({ stageCode: "PLAYOFFS", round: 2 }),
  ]
  assert.equal(drawOfRound(draws, "SWISS", 2)?.url, "https://youtu.be/new")
  assert.equal(drawOfRound(draws, "SWISS", 1)?.heldOn, "2026-11-25")
  assert.equal(drawOfRound(draws, "SWISS", 3), null)
  assert.equal(drawOfRound(undefined, "SWISS", 1), null)
})

test("clocks read as seconds and back", () => {
  assert.equal(clockSeconds("9:06:58"), 32818)
  assert.equal(clockSeconds("6:58"), 418)
  assert.equal(clockSeconds("58"), 58)
  assert.equal(clockSeconds("32818s"), 32818)
  assert.equal(clockSeconds("1h2m3s"), 3723)
  assert.equal(clockSeconds("1:75"), null)
  assert.equal(clockSeconds("abc"), null)
  assert.equal(clockSeconds(""), null)
  assert.equal(secondsClock(32818), "9:06:58")
  assert.equal(secondsClock(418), "6:58")
  assert.equal(secondsClock(5), "0:05")
})

test("a video link's start is read from t and written as t", () => {
  assert.equal(videoStart("https://www.youtube.com/watch?v=_8TXvigvw4o&t=32818s"), 32818)
  assert.equal(videoStart("https://youtu.be/_8TXvigvw4o?t=9:06:58"), 32818, "a clock typed into t reads too")
  assert.equal(videoStart("https://www.youtube.com/watch?v=abc"), null)
  assert.equal(
    withVideoStart("https://www.youtube.com/watch?v=_8TXvigvw4o", 32818),
    "https://www.youtube.com/watch?v=_8TXvigvw4o&t=32818s",
  )
  assert.equal(
    withVideoStart("https://www.youtube.com/watch?v=_8TXvigvw4o&t=60s", null),
    "https://www.youtube.com/watch?v=_8TXvigvw4o",
  )
  assert.equal(withVideoStart("not a link", 5), "not a link")
})
