import assert from "node:assert/strict"
import { test } from "node:test"
import { useState } from "react"
import { MemoryRouter } from "react-router"
import type { DocumentView, SeriesContent } from "@aov/community-contracts"
import type { Workspace } from "../src/features/competition/workspace/parts"
import { setFetch } from "./fixtures/dispatch-fetch"
import { answerConfirm, button, click, QuietResizeObserver, render, waitFor, withDom } from "./fixtures/dom"
import { match, team } from "./fixtures/match-records"

withDom({ url: "http://localhost:5175/tournaments/t", globals: () => ({ ResizeObserver: QuietResizeObserver }) })
setFetch(async () => new Response(JSON.stringify([]), { headers: { "content-type": "application/json" } }))

const { MatchPanel } = await import("../src/features/competition/workspace/match-panel")
const { tournamentApi } = await import("../src/features/tournaments/api/tournament-api")

/** A pair whose two teams are known, in a tournament whose matches nobody made yet unless a record is given. */
function Panel({ refuse = false, record }: { refuse?: boolean; record?: DocumentView<SeriesContent> }) {
  const [series, setSeries] = useState<DocumentView<SeriesContent>[]>(record ? [record] : [])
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

test("a match whose channel hid its video is marked so and loses the dead link", async () => {
  const saved: SeriesContent[] = []
  const { save } = tournamentApi
  tournamentApi.save = (async (_kind: string, entry: DocumentView<SeriesContent>, content: SeriesContent) => {
    saved.push(content)
    return { ...entry, content }
  }) as unknown as typeof tournamentApi.save
  const record = match([3, 1], { sourceUrl: "https://www.youtube.com/watch?v=LMwyudO4a94" })

  await render(<Panel record={record} />, { wrap })
  await click(document.querySelector('button[aria-label="Đổi video"]'), "the video's pencil")
  await click(document.querySelector('form[aria-label="Video của trận"] [role="checkbox"]'), "the mark")
  await click(button("Lưu video"))
  await answerConfirm("Gỡ video")
  await waitFor(() => saved.length === 1, "The mark is saved")
  tournamentApi.save = save

  assert.deepEqual([saved[0]!.videoLost, saved[0]!.sourceUrl], [true, undefined])
})

test("a match without any video left says so", async () => {
  await render(<Panel record={match([3, 1], { videoLost: true })} />, { wrap })

  assert.match(document.body.textContent ?? "", /Không còn video/)
})
