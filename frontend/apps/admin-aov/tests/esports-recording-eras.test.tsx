import assert from "node:assert/strict"
import { test } from "node:test"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import { button, click, render, waitFor, withDom } from "./fixtures/dom"
import { completeGame } from "./fixtures/match-records"

withDom({ url: "http://localhost:5175/tournaments/t/matches/s" })

const { READER_STATUS, RECORDING_ERAS, eraOf, recordingYear } =
  await import("../src/features/esports/model/recording-eras")
const { recordingProgress } = await import("../src/features/esports/model/recording-progress")
const { matchRecording } = await import("../src/features/esports/model/match-recording")
const { toolMarks } = await import("../src/features/esports/model/tool-state")
const { RecordingEraNote } = await import("../src/features/esports/components/recording-guide")

/** A complete game whose seats have no spell, the way a broadcast before 2021 leaves them. */
const withoutSpells = (number = 1): DocumentView<GameContent> => {
  const entry = completeGame(number, "a")
  return {
    ...entry,
    content: {
      ...entry.content,
      sides: entry.content.sides.map((side) => ({
        ...side,
        participants: side.participants.map((participant) => ({ ...participant, spell: null })),
      })),
    },
  }
}

test("each year belongs to the period that holds it", () => {
  assert.deepEqual(
    [2016, 2020, 2021, 2025, 2026, 2031].map((year) => eraOf(year).id),
    ["before-2021", "before-2021", "2021-2025", "2021-2025", "from-2026", "from-2026"],
  )
})

test("the year of a game is its tournament's year, then the tournament's start, then the day of the match", () => {
  assert.equal(recordingYear({ year: 2019, startsOn: "2020-01-04" }, { scheduledAt: "2020-01-05T10:00:00Z" }), 2019)
  assert.equal(recordingYear({ startsOn: "2020-12-28" }, { scheduledAt: "2021-01-02T10:00:00Z" }), 2020)
  assert.equal(recordingYear(null, { scheduledAt: "2024-03-01T10:00:00Z" }), 2024)
  assert.equal(recordingYear(null, {}), null)
})

test("a game before 2021 counts neither spells, emblems, arcana, items nor moments", () => {
  const progress = recordingProgress(withoutSpells(), 2019)

  assert.equal(progress.state, "ready")
  assert.equal(progress.done, progress.total)
  assert.deepEqual(
    progress.steps.filter((step) => step.skipped).map((step) => step.id),
    ["spells", "enchantments", "arcana", "items", "moments"],
  )
})

test("a game from 2021 on still asks for its spells", () => {
  const progress = recordingProgress(withoutSpells(), 2023)

  assert.equal(progress.state, "recording")
  assert.equal(progress.steps.find((step) => step.id === "spells")?.required, true)
})

test("a game before 2026 is not asked for its arcana, one from 2026 is", () => {
  const skipped = (year: number) =>
    recordingProgress(withoutSpells(), year)
      .steps.filter((step) => step.skipped)
      .map((step) => step.id)

  assert.deepEqual(skipped(2023), ["arcana"])
  assert.deepEqual(skipped(2026), [])
})

test("a game whose year is unknown asks for every part", () => {
  assert.equal(recordingProgress(withoutSpells()).state, "recording")
})

test("the MVP is tracked without holding a game back", () => {
  const entry = completeGame(1, "a")
  const unnamed = recordingProgress(entry).steps.find((step) => step.id === "mvp")!
  const named = recordingProgress({ ...entry, content: { ...entry.content, mvpPlayerId: "a-MID" } }).steps.find(
    (step) => step.id === "mvp",
  )!

  assert.deepEqual([unnamed.status, unnamed.required, unnamed.target], ["todo", false, "result"])
  assert.equal(named.status, "done")
})

test("a match played in 2019 without spells does not ask for them, one of 2024 does", () => {
  const gaps = (scheduledAt: string) =>
    matchRecording(
      { result: { scoreA: 1, scoreB: 0 }, bestOf: 1, scheduledAt } as Parameters<typeof matchRecording>[0],
      [withoutSpells()],
    ).gaps.map((gap) => gap.text)

  assert.equal(gaps("2019-06-01T10:00:00Z").includes("Ván 1: thiếu phụ trợ"), false)
  assert.equal(gaps("2024-06-01T10:00:00Z").includes("Ván 1: thiếu phụ trợ"), true)
})

test("the line-ups of a game before 2021 do not say spells are missing", () => {
  const entry = withoutSpells()
  const chapter = { live: true, ended: true } as Parameters<typeof toolMarks>[1]
  const marks = (year: number) =>
    toolMarks(entry.content, chapter, recordingProgress(entry, year), 0, { recording: true, followed: false })

  assert.equal(marks(2019).lineup.lacks, null)
  assert.equal(marks(2024).lineup.lacks, "thiếu phụ trợ")
})

test("the reader table has a state for every part in every period", () => {
  for (const row of READER_STATUS)
    assert.deepEqual(Object.keys(row.cells).sort(), RECORDING_ERAS.map((era) => era.id).sort(), row.part)
})

test("the note names the tournament's period and opens the guide with that period marked", async () => {
  await render(<RecordingEraNote year={2024} />)

  assert.match(document.body.textContent ?? "", /Giải năm 2024: giai đoạn 2021–2025/)
  await click(button("Quy ước theo năm"))
  const marked = await waitFor(() => document.querySelector('[role="dialog"] [aria-current="true"]'))
  assert.equal(marked.getAttribute("data-era"), "2021-2025")
  assert.match(document.querySelector('[role="dialog"]')?.textContent ?? "", /Máy đọc video đã làm được/)
})

test("the note of a tournament without a year asks for every part", async () => {
  await render(<RecordingEraNote year={null} />)

  assert.match(document.body.textContent ?? "", /Chưa rõ năm của giải/)
})
