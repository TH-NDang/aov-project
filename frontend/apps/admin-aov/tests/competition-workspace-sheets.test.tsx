import { setFetch } from "./fixtures/dispatch-fetch"
import assert from "node:assert/strict"
import { test } from "node:test"
import { useState } from "react"
import { MemoryRouter } from "react-router"
import type { WorkspaceCheck } from "../src/features/competition/workspace/model"
import type { Workspace, WorkspaceFocus } from "../src/features/competition/workspace/parts"
import { competition, stage } from "./fixtures/competition-plan"
import { button, click, render, withDom } from "./fixtures/dom"

withDom({ url: "http://localhost:5175/tournaments/event" })
setFetch(async () => new Response(JSON.stringify([]), { headers: { "content-type": "application/json" } }))

const { SetupStep } = await import("../src/features/competition/workspace/setup-step")
const { PublishSheet } = await import("../src/features/competition/workspace/publish-sheet")
const { teamViewOf } = await import("../src/features/competition/workspace/parts")

const event = competition([stage("PO", "SINGLE_ELIMINATION", ["F 1: a 3-0 b"], { name: "Playoffs" })])
const plan = { ...event.plan, venues: [], sourceUrl: "https://liquipedia.net/x", timezone: "Asia/Ho_Chi_Minh" }

/** A workspace with what the set-up and the publishing sheet read, and the place inside it kept by the test. */
const workspace = (focus: WorkspaceFocus, keep: Workspace["keep"]) =>
  ({
    entry: {
      id: "event",
      publishedAt: null,
      content: { tournament: { name: "Giải", code: "G" }, standings: event.standings, resolved: event.resolved },
    },
    access: { canWrite: true, canPublish: true, actorKey: "t" },
    plan,
    baseline: plan,
    resolved: new Map(event.resolved.map((row) => [row.key, row])),
    teams: event.teams,
    team: (id?: string | null) => teamViewOf(id ?? "", id ? event.teams[id] : undefined),
    series: [],
    rosters: [],
    loaded: true,
    canEdit: true,
    busy: false,
    dirty: false,
    focus,
    keep,
    go: () => {},
    run: () => {},
    change: () => {},
    changeAll: () => {},
  }) as unknown as Workspace

function Setup({ kept }: { kept: WorkspaceFocus[] }) {
  const [focus, setFocus] = useState<WorkspaceFocus>({})
  const ws = workspace(focus, (patch) => {
    kept.push(patch)
    setFocus((current) => ({ ...current, ...patch }))
  })
  return (
    <SetupStep
      ws={ws}
      family={{ mainEventId: "event", isPart: false, parts: [] }}
      onEditTournament={() => {}}
      onAddPart={() => {}}
    />
  )
}

const wrap = (node: React.ReactNode) => <MemoryRouter>{node}</MemoryRouter>
const sheet = () => document.querySelector<HTMLElement>('[role="dialog"]')

test("a line of the set-up opens its sheet and keeps it in the address", async () => {
  const kept: WorkspaceFocus[] = []
  await render(<Setup kept={kept} />, { wrap })

  await click(button("Địa điểm"), "the venues line")

  assert.equal(sheet()?.querySelector("h2")?.textContent, "Địa điểm")
  assert.equal(kept.at(-1)?.open, "venues")
})

test("a stage is read in its sheet until the editor asks to change it", async () => {
  await render(<Setup kept={[]} />, { wrap })

  await click(button("Giai đoạn 1: Playoffs"), "the stage line")
  assert.equal(sheet()?.querySelectorAll("input").length, 0)

  await click(button("Sửa giai đoạn", sheet()!), "the edit button")
  assert.ok(sheet()!.querySelectorAll("input").length > 0)
})

const check = (id: string, label: string, required: boolean): WorkspaceCheck => ({
  id,
  label,
  detail: "Chưa có",
  state: "todo",
  step: "overview",
  required,
})
const publishSheet = (checks: WorkspaceCheck[], upToDate = false) => (
  <PublishSheet
    ws={workspace({}, () => {})}
    found={{ issues: [], checking: false, teamName: (id) => id, nickname: (id) => id }}
    checks={checks}
    pending={[]}
    upToDate={upToDate}
    onPublish={() => {}}
    onWithdraw={() => {}}
    onClose={() => {}}
  />
)

test("what publishing waits for leads the list and holds the publication back", async () => {
  await render(publishSheet([check("rosters", "Đội hình", false), check("source", "Nguồn kiểm chứng", true)]), {
    wrap,
  })

  const todo = sheet()!.querySelector('[aria-label="Cần làm"]')!
  assert.match(todo.textContent!, /Nguồn kiểm chứng.*Đội hình/)
  assert.equal(button("Xuất bản giải đấu", sheet()!)?.disabled, true)
})

test("a tournament with only optional gaps can be published", async () => {
  await render(publishSheet([check("rosters", "Đội hình", false)]), { wrap })

  assert.equal(button("Xuất bản giải đấu", sheet()!)?.disabled, false)
})

test("a sheet with nothing new to publish says so beside a quiet publish button", async () => {
  await render(publishSheet([], true), { wrap })

  assert.match(sheet()!.textContent!, /Không có thay đổi nào chưa xuất bản/)
  assert.equal(button("Xuất bản giải đấu", sheet()!)?.dataset.variant, "outline")
})
