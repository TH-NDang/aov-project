import assert from "node:assert/strict"
import { test } from "node:test"
import type { SeriesContent } from "@aov/community-contracts"
import {
  correctionOf,
  correctionProblem,
  draftSecond,
  sourceOfMatch,
  type CorrectionDraft,
} from "../src/features/esports/model/source-corrections"
import { VIDEO_URL, recordedGame, selection } from "./fixtures/esports-desk"

const PAGE = "https://liquipedia.net/arenaofvalor/Arena_of_Valor_World_Cup/2021"
const draft = (extra: Partial<CorrectionDraft> = {}): CorrectionDraft => ({
  fault: "PICK",
  sourceUrl: PAGE,
  teamId: "a",
  written: selection("Hayate"),
  correct: selection("Violet"),
  note: "",
  seen: true,
  unsettled: false,
  ...extra,
})

test("the page of the result is the source of a match, never its video", () => {
  const series = (content: Partial<SeriesContent>) => content as SeriesContent
  const result = { scoreA: 1, scoreB: 0, sourceUrl: PAGE } as SeriesContent["result"]
  assert.equal(sourceOfMatch(series({ result, sourceUrl: VIDEO_URL })), PAGE)
  assert.equal(sourceOfMatch(series({ sourceUrl: PAGE })), PAGE)
  assert.equal(sourceOfMatch(series({ sourceUrl: VIDEO_URL })), "")
  assert.equal(sourceOfMatch(undefined), "")
})

test("a pick carries its team, both heroes and the second the draft stood on screen", () => {
  const game = recordedGame()
  assert.deepEqual(correctionOf(draft({ note: " Ban đúng. " }), game, "2026-12-19"), {
    sourceUrl: PAGE,
    fault: "PICK",
    teamId: "a",
    written: selection("Hayate"),
    correct: selection("Violet"),
    evidenceUrl: VIDEO_URL,
    evidenceSecond: draftSecond(game),
    checkedOn: "2026-12-19",
    note: "Ban đúng.",
  })
})

test("swapped teams carry neither a team nor a hero left over from another kind", () => {
  const point = correctionOf(draft({ fault: "TEAMS_SWAPPED", seen: false }), recordedGame(), "2026-12-19")
  assert.deepEqual(point, { sourceUrl: PAGE, fault: "TEAMS_SWAPPED", checkedOn: "2026-12-19" })
})

test("a turn nobody could verify carries no right hero and no moment of the video", () => {
  const doubted = draft({ unsettled: true, note: "Không còn video." })
  assert.deepEqual(correctionOf(doubted, recordedGame(), "2026-12-19"), {
    sourceUrl: PAGE,
    fault: "PICK",
    teamId: "a",
    written: selection("Hayate"),
    checkedOn: "2026-12-19",
    note: "Không còn video.",
    unsettled: true,
  })
})

test("a turn in doubt needs the hero of the source and a reason", () => {
  const doubted = (extra: Partial<CorrectionDraft>) => correctionProblem(draft({ unsettled: true, ...extra }))
  assert.equal(doubted({ note: "Không còn video." }), null)
  assert.match(doubted({}) ?? "", /vì sao/)
  assert.match(doubted({ note: "Không còn video.", written: null }) ?? "", /tướng nguồn ghi/)
})

test("a point says what it still lacks", () => {
  assert.equal(correctionProblem(draft()), null)
  assert.match(correctionProblem(draft({ sourceUrl: "liquipedia" })) ?? "", /link/)
  assert.match(correctionProblem(draft({ teamId: "" })) ?? "", /đội/)
  assert.match(correctionProblem(draft({ written: null, correct: null })) ?? "", /Chọn tướng/)
  assert.match(correctionProblem(draft({ correct: selection("Hayate") })) ?? "", /khác nhau/)
  assert.match(correctionProblem(draft({ fault: "OTHER" })) ?? "", /sai điều gì/)
})

test("a turn the source leaves out needs the right hero alone", () => {
  assert.equal(correctionProblem(draft({ fault: "BAN", written: null })), null)
})
