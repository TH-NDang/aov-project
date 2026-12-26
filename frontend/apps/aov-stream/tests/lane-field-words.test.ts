import assert from "node:assert/strict"
import { test } from "node:test"
import { emptyTally } from "../src/lib/end-stats.ts"
import type { LaneField, LaneMember } from "../src/lib/lane-field.ts"
import { axisFigure, axisPlaceTold, axisTold, fieldNote, scoreTold, standoutText } from "../src/lib/lane-field-words.ts"
import type { Place } from "../src/lib/peer-places.ts"
import { betterPlace, middleOf, placesOf } from "../src/lib/peer-places.ts"

const vi = (words: string) => words
const en = (_: string, words: string) => words
const place = (level: number, rank = 1): Place => ({ value: 1, rank, of: 17, level })

const member: LaneMember = {
  playerId: "p",
  teamId: null,
  tally: {
    ...emptyTally(),
    games: 5,
    scored: 5,
    kills: 12,
    deaths: 4,
    dealtTimed: 60000,
    dealtSeconds: 900,
    teamed: 5,
    involved: 30,
    teamKills: 40,
  },
  places: { kills: place(10), dealt: place(9.4), involved: place(8.25, 3), deaths: place(5.5, 8), taken: null },
  score: { ...place(10), value: 8.2875 },
}
const field = { lane: "JUNGLE" } as const

test("a score says the place it gives and what it is the average of", () => {
  assert.deepEqual(scoreTold(member, field, vi, "vi-VN"), {
    label: "Hạng 1 trong 17 người đi rừng",
    line: "(hạ gục 10,0 + sát thương 9,4 + tham gia 8,3 + ít chết 5,5) ÷ 4",
  })
  assert.equal(scoreTold(member, field, en, "en-US").label, "No. 1 of 17 junglers")
})

test("an axis says its place and the figure it comes from, one nobody read nothing", () => {
  assert.deepEqual(axisPlaceTold(member, "dealt", field, vi, "vi-VN"), {
    label: "Hạng 1 trong 17 người đi rừng",
    line: "Trung bình gây 4.000 sát thương mỗi phút",
  })
  assert.equal(axisPlaceTold(member, "taken", field, vi, "vi-VN"), null)
  assert.equal(axisTold(member, "dealt", vi, "vi-VN")!.line, "60.000 sát thương ÷ 15 phút thi đấu")
  assert.equal(axisTold(member, "deaths", en, "en-US")!.line, "4 deaths ÷ 5 games")
})

test("a figure is written as its axis counts it", () => {
  assert.equal(axisFigure("kills", 2.44, "vi-VN"), "2,4")
  assert.equal(axisFigure("involved", 0.75, "en-US"), "75%")
  assert.equal(axisFigure("dealt", 4200.6, "vi-VN"), "4.201")
  assert.equal(axisFigure("taken", null, "vi-VN"), "–")
})

test("who the places are among, and what stands out, are said in words", () => {
  const lane = { lane: "MID", members: [member, member] } as unknown as LaneField
  assert.equal(fieldNote(lane, 141, vi), "hạng trong 2 người đi đường giữa, từ 5 ván")
  assert.equal(standoutText(["dealt", "deaths"], "strong", vi), "gây nhiều sát thương, ít chết")
  assert.equal(standoutText(["kills"], "weak", en), "few kills")
})

test("a place counts those beaten, one level with it as half", () => {
  assert.deepEqual(
    placesOf([1, 2, 2, 3, null]).map((item) => item && [item.rank, item.of, item.level]),
    [[4, 4, 1], [2, 4, 5.5], [2, 4, 5.5], [1, 4, 10], null],
  )
  assert.deepEqual(
    placesOf([1, 3], true).map((item) => item!.rank),
    [1, 2],
  )
  assert.deepEqual(placesOf([7, null]), [null, null])
  assert.equal(middleOf([4, null, 1, 2, 3]), 2.5)
  assert.equal(middleOf([null]), null)
  assert.equal(betterPlace(place(9, 1), place(5, 2)), "own")
  assert.equal(betterPlace(place(9, 2), place(9, 2)), null)
  assert.equal(betterPlace(place(9, 2), null), null)
})
