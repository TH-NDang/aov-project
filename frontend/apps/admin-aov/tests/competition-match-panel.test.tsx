import assert from "node:assert/strict"
import { test } from "node:test"
import { useState } from "react"
import { MemoryRouter } from "react-router"
import type { DocumentView, SeriesContent } from "@aov/community-contracts"
import type { Workspace } from "../src/features/competition/workspace/parts"
import { setFetch } from "./fixtures/dispatch-fetch"
import { button, click, render, waitFor, withDom } from "./fixtures/dom"
import { match, team } from "./fixtures/match-records"

withDom({ url: "http://localhost:5175/tournaments/t" })
setFetch(async () => new Response(JSON.stringify([]), { headers: { "content-type": "application/json" } }))

const { MatchPanel } = await import("../src/features/competition/workspace/match-panel")

/** A pair whose two teams are known, in a tournament whose matches nobody made yet. */
function Panel({ refuse = false }: { refuse?: boolean }) {
  const [series, setSeries] = useState<DocumentView<SeriesContent>[]>([])
  const pair = {
    key: "SF1",
    stageCode: "PO",
    round: 1,
    bestOf: 5,
    a: { type: "TEAM", teamId: "a" },
    b: { type: "TEAM", teamId: "b" },
    seriesId: series[0]?.id,
  } as const
  const ws = {
    entry: { id: "t", content: { people: {}, players: {}, tournament: {} } },
    access: { actorKey: "t" },
    plan: { stages: [], matches: [pair], sourceUrl: "https://example.test/results", playoffSeeds: {} },
    resolved: new Map([["SF1", { key: "SF1", teamAId: "a", teamBId: "b", consistent: true }]]),
    teams: { a: team("a"), b: team("b") },
    team,
    series,
    rosters: [],
    canEdit: true,
    openMatches: async () => {
      if (refuse) throw new Error("refused")
      setSeries([match()])
    },
  } as unknown as Workspace
  return <MatchPanel ws={ws} match={pair} />
}
const wrap = (node: React.ReactNode) => <MemoryRouter>{node}</MemoryRouter>
const scores = () => document.querySelectorAll('input[inputmode="numeric"], input[type="number"]')

test("a pair nobody made a match for goes straight to its score", async () => {
  await render(<Panel />, { wrap })
  await click(button("Nhập tỷ số"))
  await waitFor(() => scores().length === 2, "The score is asked for")
})

test("a match that could not be made keeps the way to its score", async () => {
  await render(<Panel refuse />, { wrap })
  await click(button("Nhập tỷ số"))
  assert.equal(scores().length, 0)
  assert.ok(button("Nhập tỷ số"))
})
