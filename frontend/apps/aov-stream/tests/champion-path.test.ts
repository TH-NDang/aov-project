import assert from "node:assert/strict"
import { test } from "node:test"
import { teamPath } from "../src/lib/champion-path.ts"
import { competitionMatches } from "../src/lib/match-model.ts"
import { tableThenBracket } from "./fixtures/table-then-bracket.ts"

const pathOf = (teamId: string) => {
  const view = tableThenBracket()
  return teamPath(view, competitionMatches([view]), teamId).map((step) =>
    step.kind === "stage"
      ? [step.stage.code, step.result.mark]
      : [step.entry.match.key, step.them.teamId, `${step.us.score}–${step.them.score}`],
  )
}

test("the champion's way is its place in the table, then each bracket match it played in the order played", () => {
  assert.deepEqual(pathOf("b"), [
    ["RR", "2"],
    ["usf2", "d", "4–1"],
    ["uf", "a", "4–3"],
    ["gf", "c", "4–2"],
  ])
})

test("a team that came up through the lower bracket keeps its loss on the way", () => {
  assert.deepEqual(
    pathOf("c").map(([key]) => key),
    ["RR", "usf1", "lr1", "lsf", "lf", "gf"],
  )
})
