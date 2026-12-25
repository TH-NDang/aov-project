import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import { MemoryRouter } from "react-router"
import type { DataIssue } from "../src/features/competition/workspace/data-checks"
import type { WorkspaceCheck } from "../src/features/competition/workspace/model"
import type { Workspace } from "../src/features/competition/workspace/parts"
import { answerConfirm, button, click, render, waitFor, withDom } from "./fixtures/dom"
import { completeGame, team } from "./fixtures/match-records"

withDom({ url: "http://localhost:5175/tournaments/event" })

const { tournamentApi } = await import("../src/features/tournaments/api/tournament-api")
const { useWaitingWork } = await import("../src/features/competition/workspace/use-waiting-work")
const { WaitingStrip } = await import("../src/features/competition/workspace/waiting-strip")
const { DataChecksPanel } = await import("../src/features/competition/workspace/data-checks-panel")
const { ApiError } = await import("../src/lib/api/errors")

const original = { ...tournamentApi }
afterEach(() => Object.assign(tournamentApi, original))

const check = (id: string, more: Partial<WorkspaceCheck> = {}): WorkspaceCheck => ({
  id,
  title: `Còn ${id}`,
  detail: "Mở để làm",
  act: `Làm ${id}`,
  state: "todo",
  step: "overview",
  required: false,
  ...more,
})
const unscored: DataIssue = { kind: "SCORE_UNREAD", key: "unread", matches: 2 }

type Props = {
  id: string
  published?: boolean
  checks?: WorkspaceCheck[]
  issues?: DataIssue[]
  games?: Workspace["games"]
  canPublish?: boolean
  organizerPageId?: string
  went?: unknown[]
}
/** The strip over the tabs and the whole list, both from the same work. */
function Screen({
  id,
  published,
  checks = [],
  issues = [],
  games = [],
  canPublish = true,
  organizerPageId,
  went = [],
}: Props) {
  const ws = {
    entry: { id, publishedAt: published ? "2026-12-01T00:00:00Z" : null, content: { tournament: {} } },
    access: { canWrite: true, canPublish },
    plan: { stages: [], organizerPageId },
    canEdit: true,
    games,
    series: [],
    team,
    go: (...place: unknown[]) => went.push(place),
  } as unknown as Workspace
  const found = { issues, checking: false, teamName: (team: string) => team, nickname: (player: string) => player }
  const work = useWaitingWork(ws, found, checks)
  return (
    <>
      <WaitingStrip ws={ws} work={work} />
      <DataChecksPanel work={work} />
    </>
  )
}
const show = (props: Props) => render(<Screen {...props} />, { wrap: (node) => <MemoryRouter>{node}</MemoryRouter> })
const strip = () => document.querySelector<HTMLElement>('[aria-label="Việc đang chờ"]')
const list = () => document.querySelector<HTMLElement>('[aria-label="Cần làm"]')!
const titles = (within: HTMLElement | null) =>
  [...(within?.querySelectorAll("li") ?? [])].map((row) => row.querySelector(".type-body")?.textContent)

const checks = [
  check("rosters"),
  check("results"),
  check("source", { required: true }),
  check("teams", { state: "ok" }),
]

test("a first publication asks first for what it cannot do without", async () => {
  await show({ id: "draft", checks, issues: [unscored] })
  assert.deepEqual(titles(list()), ["Còn source", "Còn results", "Đã ghi đủ ván nhưng chưa có tỷ số", "Còn rosters"])
})

test("a tournament readers already see asks first for the scores of what was played", async () => {
  await show({ id: "public", published: true, checks, issues: [unscored] })
  assert.deepEqual(titles(list()), ["Còn results", "Còn source", "Đã ghi đủ ván nhưng chưa có tỷ số", "Còn rosters"])
})

test("the strip holds the first three and says how many there are, the rest a press away", async () => {
  const went: unknown[] = []
  await show({ id: "four", checks, issues: [unscored], went })
  assert.deepEqual(titles(strip()), titles(list()).slice(0, 3))
  await click(button("Xem cả 4 việc đang chờ"))
  assert.deepEqual(went, [["publish"]])
})

test("a press on the strip goes to the place where the work is done", async () => {
  const went: unknown[] = []
  await show({ id: "press", checks: [check("results", { step: "schedule", focus: { open: "results" } })], went })
  await click(button("Làm results", strip()!))
  assert.deepEqual(went, [["schedule", { open: "results" }]])
})

test("a channel that is not public leads to its own page", async () => {
  await show({ id: "channel", checks: [check("organizer")], organizerPageId: "garena" })
  assert.equal(strip()!.querySelector("a")?.getAttribute("href"), "/pages/garena")
})

test("the strip goes once nothing waits, and the list says so", async () => {
  await show({ id: "clean", checks: [check("teams", { state: "ok" })] })
  assert.equal(strip(), null)
  assert.match(list().textContent ?? "", /Không còn việc nào đang chờ/)
})

test("games ready for readers are published from the strip, after one question", async () => {
  const published: string[] = []
  tournamentApi.publish = async (entry) => {
    published.push(entry.id)
    return entry
  }
  await show({ id: "games", games: [completeGame(1, "a"), completeGame(2, "b")] })
  await click(button("Xuất bản 2 ván", strip()!))
  await answerConfirm("Xuất bản 2 ván")
  await waitFor(() => published.length === 2, "Both games go out")
})

test("someone who may not publish is not offered the games that are ready", async () => {
  await show({ id: "writer", games: [completeGame(1, "a")], canPublish: false })
  assert.equal(strip(), null)
})

test("games the service refused stay on the strip with the way to the reasons", async () => {
  const went: unknown[] = []
  tournamentApi.publish = async () => {
    throw new ApiError({ status: 409, code: "TOURNAMENT_VERSION_CONFLICT" })
  }
  await show({ id: "refused", games: [completeGame(1, "a")], went })
  await click(button("Xuất bản 1 ván", strip()!))
  await answerConfirm("Xuất bản 1 ván")
  await waitFor(() => titles(strip()).includes("1 ván không xuất bản được"), "The refusal shows")
  await click(button("Xem lý do", strip()!))
  assert.deepEqual(went, [["publish"]])
})
