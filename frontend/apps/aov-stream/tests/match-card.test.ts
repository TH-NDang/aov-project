import assert from "node:assert/strict"
import { test } from "node:test"
import { matchCard, matchCardStamp, matchPicture } from "../src/lib/seo/match-card.ts"
import { competition, matchesOf, winnerOf } from "./fixtures/competition.ts"

const [played, next, open] = matchesOf(
  competition([
    { key: "S1", a: "a", b: "b", score: [3, 1], scheduledAt: "2026-07-11T11:30:00Z" },
    { key: "S2", a: "c", b: "d", scheduledAt: "2026-07-12T18:00:00Z" },
    { key: "F", a: winnerOf("S2"), b: winnerOf("S2") },
  ]),
)

test("the picture of a match tells its teams, its score and its day where it is played", () => {
  const card = matchCard(played!, "vi-VN")
  assert.deepEqual(
    card.sides.map(({ name, short, score, won, lost }) => [name, short, score, won, lost]),
    [
      ["Đội A", "A", 3, true, false],
      ["Đội B", "B", 1, false, true],
    ],
  )
  assert.deepEqual([card.tournament, card.bestOf, card.day], ["Giải thử", 5, "11/07/2026"])
})

test("a match to come tells the hour on the calendar of its zone, with the zone", () => {
  const card = matchCard(next!, "vi-VN")
  assert.deepEqual([card.day, card.hour, card.zone], ["13/07/2026", "01:00", "GMT+7"])
  assert.equal(card.sides[0]!.score, null)
})

test("the picture's address is new once the match has its score, and there is none while nobody is known", () => {
  const before = { ...matchCard(played!, "vi-VN") }
  before.sides = before.sides.map((side) => ({ ...side, score: null, won: false, lost: false }))
  assert.notEqual(matchCardStamp(before), matchCardStamp(matchCard(played!, "vi-VN")))
  const picture = matchPicture(played!, "en-US")!
  assert.equal(picture.url, `/share/match/en/competition/S1.jpg?v=${matchCardStamp(matchCard(played!, "en-US"))}`)
  assert.deepEqual([picture.wide, picture.width, picture.height], [true, 1200, 630])
  assert.equal(matchPicture(open!, "vi-VN"), null)
})
