import assert from "node:assert/strict"
import { test } from "node:test"
import { useState } from "react"
import { MemoryRouter } from "react-router"
import type { Workspace, WorkspaceFocus } from "../src/features/competition/workspace/parts"
import { competition, roundRobin, stage } from "./fixtures/competition-plan"
import { button, click, render, withDom } from "./fixtures/dom"

withDom({ url: "http://localhost:5175/tournaments/event" })

const { ScheduleStep } = await import("../src/features/competition/workspace/schedule-step")
const { teamViewOf } = await import("../src/features/competition/workspace/parts")

/** A finished event: a league, then playoffs typed in team by team, so their matches are not joined into a bracket. */
const event = competition([
  stage("GROUP", "ROUND_ROBIN", roundRobin("G", "abcd"), { name: "Vòng bảng" }),
  stage("PO", "SINGLE_ELIMINATION", ["SF1 1: a 3-1 d", "SF2 1: b 3-2 c", "F 2: a 3-0 b"], { name: "Playoffs" }),
])

/** The schedule step as the workspace draws it, with the place inside it kept the way the address keeps it. */
function Screen({ canEdit = true, plan = event.plan }: { canEdit?: boolean; plan?: typeof event.plan }) {
  const [focus, setFocus] = useState<WorkspaceFocus>({ stage: "PO" })
  const ws = {
    entry: { id: "event", content: { standings: event.standings, resolved: event.resolved } },
    plan,
    baseline: plan,
    resolved: new Map(event.resolved.map((row) => [row.key, row])),
    teams: event.teams,
    team: (id?: string | null) => teamViewOf(id ?? "", id ? event.teams[id] : undefined),
    series: [],
    rosters: [],
    games: [],
    loaded: true,
    canEdit,
    access: { canWrite: canEdit, canPublish: canEdit, actorKey: "t" },
    busy: false,
    dirty: false,
    focus,
    keep: (patch: WorkspaceFocus) => setFocus((current) => ({ ...current, ...patch })),
    go: () => {},
    run: () => {},
    change: () => {},
    changeAll: () => {},
  } as unknown as Workspace
  return <ScheduleStep ws={ws} final="waiting" />
}

const sheets = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
const titles = () => sheets().map((sheet) => sheet.querySelector("h2")?.textContent)
const closeSheet = () =>
  click(
    [...sheets()[0]!.querySelectorAll("button")].find((entry) => entry.textContent === "Close"),
    "the sheet's close button",
  )
const tab = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((element) => element.textContent?.includes(name))
const screen = (props: { canEdit?: boolean; plan?: typeof event.plan } = {}) =>
  render(<Screen {...props} />, { wrap: (node) => <MemoryRouter>{node}</MemoryRouter> })

test("opening and closing the schedule tools again and again shows one sheet at most", async () => {
  await screen()

  for (let round = 0; round < 3; round++) {
    await click(button("Công cụ lịch"), "tools button")
    assert.deepEqual(titles(), ["Công cụ lịch"], `open, round ${round + 1}`)
    await closeSheet()
    assert.equal(sheets().length, 0, `closed, round ${round + 1}`)
  }
})

test("a stage whose tools have nothing left to do shows no tools button", async () => {
  // Every match has been opened for results, so only the playoffs still have places to join.
  const opened = {
    ...event.plan,
    matches: event.plan.matches.map((match) => ({ ...match, seriesId: `s-${match.key}` })),
  }
  await screen({ plan: opened })

  assert.ok(button("Công cụ lịch"), "the playoffs can still be joined")
  await click(tab("Vòng bảng"), "league tab")
  assert.equal(button("Công cụ lịch"), undefined)
})

test("the schedule tools work on the stage on screen", async () => {
  await screen()

  await click(tab("Vòng bảng"), "league tab")
  await click(button("Công cụ lịch"), "tools button")
  assert.match(sheets()[0]!.textContent!, /Vòng bảng/)
})

test("a match pressed in the bracket opens beside it", async () => {
  await screen()

  await click(document.querySelector(".adm-bracket button[aria-pressed]"), "a card")
  assert.equal(sheets().length, 1)
  assert.match(sheets()[0]!.textContent!, /Kết quả/)
})

test("the final places follow the stages", async () => {
  await screen()

  assert.deepEqual(
    [...document.querySelectorAll('[role="tab"]')].map((element) => element.textContent?.replace(/\d+\/\d+$/, "")),
    ["Vòng bảng", "Playoffs", "Chung cuộc"],
  )
})
