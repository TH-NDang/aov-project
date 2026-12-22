import assert from "node:assert/strict"
import { test } from "node:test"
import { awardKinds } from "../src/features/community/model/award-kinds.ts"
import type { AchievementGroup } from "../src/features/community/model/profile-records-model.ts"

const won = (title: string, ...awards: string[]): AchievementGroup => ({
  key: title,
  title,
  placements: [],
  ranks: [],
  awards,
})

test("awards are gathered by kind, the finest first, whatever order the record lists them in", () => {
  const kinds = awardKinds([
    won("Spring", "Week 3 Best Line-up", "First Kill Grand Finals Game 6", "MVP of Week 7"),
    won("Winter", "Finals MVP", "Week 4 Best Line-up"),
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

test("a competition is named once for a kind, with each time it gave the award in both languages", () => {
  const [lineup] = awardKinds([won("Spring", "Playoffs Week 8 Best Line-up", "Week 4 Best Line-up")])

  assert.equal(lineup!.lines.length, 1)
  assert.deepEqual(lineup!.lines[0]!.times, [
    ["Play-off, Tuần 8", "Playoffs, Week 8"],
    ["Tuần 4", "Week 4"],
  ])
})

test("an award of a lane says which lane, and one of no known kind keeps its title", () => {
  const [lane, other] = awardKinds([won("Winter", "Best Jungler Week 3", "Top Plays of the Second Leg")])

  assert.deepEqual([lane!.kind, lane!.lines[0]!.times[0]![1]], ["LANE", "Jungle, Week 3"])
  assert.deepEqual([other!.kind, other!.lines[0]!.times[0]![0]], ["OTHER", "Top Plays of the Second Leg"])
})
