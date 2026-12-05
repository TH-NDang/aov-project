import assert from "node:assert/strict"
import { test } from "node:test"
import { competitionProgress, stagePhases } from "../src/lib/stage-phases.ts"
import { competition, on, stage } from "./fixtures/competition.ts"

const finished = { status: "FINISHED" }

test("stages come in play order with their days and how far each has come", () => {
  const view = competition(
    [
      { key: "f", stageCode: "KO", a: "a", b: "b", scheduledAt: on(20) },
      { key: "m1", stageCode: "RR", a: "a", b: "b", score: [3, 0], scheduledAt: on(1) },
      { key: "m2", stageCode: "RR", a: "a", b: "c", scheduledAt: on(5) },
    ],
    { stages: [stage("KO"), stage("RR", { format: "ROUND_ROBIN" })] },
  )

  assert.deepEqual(
    stagePhases(view, Date.parse(on(3))).map(({ stage: item, startsOn, endsOn, played, matches, state }) => [
      item.code,
      startsOn,
      endsOn,
      played,
      matches,
      state,
    ]),
    [
      ["RR", "2026-11-01", "2026-11-05", 1, 2, "NOW"],
      ["KO", "2026-11-20", "2026-11-20", 0, 1, "NEXT"],
    ],
  )
  assert.deepEqual(competitionProgress(view), { played: 1, total: 3 })
})

test("a match with a day but no hour yet counts on that day", () => {
  const view = competition([
    { key: "r1", a: "a", b: "b", score: [2, 1], scheduledAt: on(3) },
    { key: "r3", a: "a", b: "c", day: "2026-11-13" },
    { key: "r2", a: "b", b: "c", day: "2026-11-09" },
  ])

  const [phase] = stagePhases(view, Date.parse(on(5)))
  assert.deepEqual([phase?.startsOn, phase?.endsOn, phase?.undated], ["2026-11-03", "2026-11-13", false])
})

test("a stage stays open at its end while a match has neither an hour nor a day", () => {
  const view = competition([
    { key: "r1", a: "a", b: "b", day: "2026-11-09" },
    { key: "r2", a: "a", b: "c" },
    { key: "r3", a: "b", b: "c", day: "soon" },
  ])

  const [phase] = stagePhases(view, Date.parse(on(9)))
  assert.deepEqual(
    [phase?.startsOn, phase?.endsOn, phase?.undated, phase?.state],
    ["2026-11-09", "2026-11-09", true, "NOW"],
  )
})

test("every stage of a finished event is done, even with results never entered", () => {
  const view = competition([{ key: "m", a: "a", b: "b", scheduledAt: on(1) }], { tournament: finished })

  assert.deepEqual(
    stagePhases(view).map((phase) => phase.state),
    ["DONE"],
  )
})
