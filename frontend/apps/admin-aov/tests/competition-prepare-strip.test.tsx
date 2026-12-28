import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import type { CompetitionSummary, TournamentContent } from "@aov/community-contracts"
import type { Workspace } from "../src/features/competition/workspace/parts"
import { button, click, render, waitFor, withDom } from "./fixtures/dom"
import { onePage } from "./fixtures/tournament-list-data"

withDom({ url: "http://localhost:5175/tournaments/event" })

const { competitionApi } = await import("../src/features/competition/competition-api")
const { PrepareStrip } = await import("../src/features/competition/workspace/prepare-strip")

const original = { ...competitionApi }
afterEach(() => Object.assign(competitionApi, original))

const season = (id: string, name: string, tournament: Partial<TournamentContent>): CompetitionSummary => ({
  id,
  entrants: 8,
  matches: 40,
  tournament: { code: id, name, region: "VN", year: Number(name.slice(-4)), status: "FINISHED", ...tournament },
})

type Known = { startsOn?: string; entrants?: number; stages?: number; matches?: number }
async function show(circuit: string, known: Known, seasons: CompetitionSummary[] = []) {
  Object.assign(competitionApi, { inCircuit: async () => onePage(seasons) })
  const went: unknown[] = []
  const list = (count = 0) => Array.from({ length: count }, () => ({}))
  const ws = {
    entry: {
      id: "event",
      content: { tournament: { startsOn: known.startsOn, expectedFrom: "2027-02", expectedUntil: "2027-04" } },
    },
    access: { actorKey: "t" },
    plan: {
      circuitPageId: circuit,
      entrants: list(known.entrants),
      stages: list(known.stages),
      matches: list(known.matches),
    },
    canEdit: true,
    go: (step: string) => went.push(step),
    openCopy: (...asked: unknown[]) => went.push(asked),
  } as unknown as Workspace
  await render(<PrepareStrip ws={ws} onDates={() => went.push("dates")} />)
  return went
}
const steps = () => [...document.querySelectorAll(".prs li button")]
const words = () => steps().map((step) => [...step.querySelectorAll(".prs-step > *")].map((line) => line.textContent))

test("a tournament still ahead lists what it is made ready with, each a press from where it is entered", async () => {
  const went = await show("alone", { entrants: 8 })
  assert.deepEqual(words(), [
    ["Ngày thi đấu", "Tháng 2 – 4/2027"],
    ["Đội", "8 đội"],
    ["Thể thức", "Chưa có"],
    ["Lịch đấu", "Chưa có"],
  ])
  assert.deepEqual(
    steps().map((step) => step.hasAttribute("data-known")),
    [false, true, false, false],
  )
  for (const step of steps()) await click(step)
  assert.deepEqual(went, ["dates", "teams", "format", "schedule"])
})

test("the last season played of the circuit is offered to copy from, not one still to come", async () => {
  const went = await show("league", {}, [
    season("next", "League Mùa Đông 2027", { status: "ANNOUNCED", expectedFrom: "2027-08" }),
    season("spring", "League Mùa Xuân 2026", { startsOn: "2026-02-01" }),
    season("winter", "League Mùa Đông 2026", { startsOn: "2026-08-01" }),
  ])
  await click(await waitFor(() => button("Chép từ mùa Đông 2026"), "The season before is read"))
  assert.deepEqual(went, [[["entrants", "rosters", "stages"], "winter"]])
})

test("the line goes once everything is known", async () => {
  await show("ready", { startsOn: "2027-02-20", entrants: 8, stages: 2, matches: 40 })
  assert.equal(document.querySelector(".prs"), null)
})
