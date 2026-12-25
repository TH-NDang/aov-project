import assert from "node:assert/strict"
import { test } from "node:test"
import { awardKinds } from "../src/features/community/model/award-kinds.ts"

const won = (...awards: string[]) => ({ awards })

test("awards are gathered by kind, the finest first, whatever order the record lists them in", () => {
  const kinds = awardKinds([
    won("Week 3 Best Line-up", "First Kill Grand Finals Game 6", "MVP of Week 7"),
    won("Finals MVP", "Week 4 Best Line-up"),
  ])

  assert.deepEqual(
    kinds.map(({ kind, count }) => [kind, count]),
    [
      ["FMVP", 1],
      ["LINEUP", 2],
      ["WEEK_MVP", 1],
      ["FIRST_KILL", 1],
    ],
  )
})

test("a kind tells each time it was won, in both languages", () => {
  const [lineup] = awardKinds([won("Playoffs Week 8 Best Line-up", "Week 4 Best Line-up")])

  assert.deepEqual(lineup!.times, [
    ["Play-off, Tuần 8", "Playoffs, Week 8"],
    ["Tuần 4", "Week 4"],
  ])
})

test("an award of a lane says which lane, and one of no known kind keeps its title", () => {
  const [lane, other] = awardKinds([won("Best Jungler Week 3", "Top Plays of the Second Leg")])

  assert.deepEqual([lane!.kind, lane!.times[0]![1]], ["LANE", "Jungle, Week 3"])
  assert.deepEqual([other!.kind, other!.times[0]![0]], ["OTHER", "Top Plays of the Second Leg"])
})
