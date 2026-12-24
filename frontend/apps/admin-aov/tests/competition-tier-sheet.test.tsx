import { setFetch } from "./fixtures/dispatch-fetch"
import assert from "node:assert/strict"
import { test } from "node:test"
import type { DocumentView, TierAssessment, TournamentContent } from "@aov/community-contracts"
import type { Workspace } from "../src/features/competition/workspace/parts"
import { button, choose, click, render, type, withDom } from "./fixtures/dom"

withDom({ url: "http://localhost:5175/tournaments/event" })
setFetch(async () => new Response("{}", { headers: { "content-type": "application/json" } }))

const { tournamentApi } = await import("../src/features/tournaments/api/tournament-api")
const { TierSheet, tierSummary } = await import("../src/features/competition/workspace/tier-sheet")

const saved: TournamentContent[] = []
tournamentApi.save = (async (_kind, entry, next) => {
  saved.push(next as TournamentContent)
  return entry
}) as typeof tournamentApi.save

const content: TournamentContent = { code: "aog-2017", name: "AOG 2017", region: "VN", tier: "C" }
const assessment: TierAssessment = {
  score: {
    tier: "C",
    points: 34.1,
    parts: [
      { criterion: "ROLE", points: 16, most: 30 },
      { criterion: "DRAFT", points: null, most: 10 },
    ],
    facts: {
      role: "TOP_LEAGUE",
      teams: 8,
      abroad: 2,
      games: 64,
      gamesWithVideo: 48,
      year: 2017,
      cancelled: false,
      matches: 28,
      played: 28,
    },
  },
  changedAt: "2026-12-24T08:00:00Z",
}
const sheet = () => document.querySelector<HTMLElement>('[role="dialog"]')!
const show = (tournament: TournamentContent, tierAssessment?: TierAssessment) =>
  render(
    <TierSheet
      ws={{ entry: { id: "event", tierAssessment }, canEdit: true } as unknown as Workspace}
      tournament={{ id: "event", version: 3, content: tournament } as DocumentView<TournamentContent>}
      onClose={() => {}}
    />,
  )

test("the sheet shows the points of every criterion with what each was read from", async () => {
  await show(content, assessment)

  const [role, draft] = [...sheet().querySelectorAll("li")].map((row) => row.textContent!)
  assert.match(sheet().textContent!, /34,1 trên 100 điểm/)
  assert.match(role!, /Vai trò16\/30.*Giải khu vực có đội ra quốc tế/)
  assert.match(draft!, /Chưa tính.*Chưa ghi luật cấm chọn/)
  assert.equal(button("Lưu", sheet())?.disabled, true)
})

test("a tier is pinned only with its reason", async () => {
  await show(content, assessment)

  await choose(sheet().querySelector("select")!, "B")
  assert.equal(button("Lưu", sheet())?.disabled, true)
  await type(sheet().querySelector("input")!, " Giải đầu tiên của Việt Nam ")
  await click(button("Lưu", sheet()), "the save button")

  assert.deepEqual(saved.at(-1)?.tierPin, { tier: "B", reason: "Giải đầu tiên của Việt Nam" })
})

test("a tournament that has not begun takes the tier expected of it", async () => {
  await show(content)

  await choose(sheet().querySelector("select")!, "A")
  await click(button("Lưu", sheet()), "the save button")

  assert.equal(saved.at(-1)?.tier, "A")
  assert.equal(saved.at(-1)?.tierPin, undefined)
})

test("the set-up line tells a tier from points, a pinned one and an expected one apart", () => {
  const pinned = { ...content, tierPin: { tier: "A" as const, reason: "Giải đầu tiên" } }

  assert.equal(tierSummary(content, assessment), "Hạng C, 34,1 trên 100 điểm")
  assert.equal(tierSummary(pinned, assessment), "Hạng A, ghim: Giải đầu tiên")
  assert.equal(tierSummary(content), "Hạng C dự kiến")
  assert.equal(tierSummary({ ...content, tier: undefined }), "Chưa xếp hạng")
})
