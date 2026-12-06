import assert from "node:assert/strict"
import { test } from "node:test"
import { useState } from "react"
import type { CompetitionPlan, PrizeLine } from "@aov/community-contracts"
import { competition, stage } from "./fixtures/competition-plan"
import { button, click, render, type, withDom } from "./fixtures/dom"

withDom({ url: "http://localhost:5175/tournaments/event?step=overview" })

const { CompetitionPrizesFields } = await import("../src/features/competition/competition-prizes-fields")

/** A group of three played to two games won, its matches not played yet, then a final no line pays for. */
const { plan } = competition(
  [
    stage("GROUP", "ROUND_ROBIN", ["G1 1: a - b", "G2 1: a - c", "G3 1: b - c"], { name: "Vòng bảng", bestOf: 3 }),
    stage("FINAL", "SINGLE_ELIMINATION", ["F 1: ? - ?"], { name: "Chung kết", bestOf: 5 }),
  ],
  {
    prizes: [
      { place: "1", amount: 100 },
      { stageCode: "GROUP", leg: null, score: "2-0", amount: 30 },
      { stageCode: "GROUP", leg: null, score: "0-2", amount: 0 },
      { stageCode: "GROUP", leg: null, score: "2-1", amount: 20 },
      { stageCode: "GROUP", leg: null, score: "1-2", amount: 10 },
      { award: "MVP", amount: 5 },
    ],
  },
)

// The fixture plays every match to five games; the group's are played to three.
plan.matches = plan.matches.map((match) => (match.stageCode === "GROUP" ? { ...match, bestOf: 3 } : match))

/** The fields over a plan that keeps their changes, and the lines they sent last. */
function Fields({ start, sent }: { start: CompetitionPlan; sent: PrizeLine[][] }) {
  const [prizes, setPrizes] = useState(start.prizes ?? [])
  return (
    <CompetitionPrizesFields
      plan={{ ...start, prizes }}
      disabled={false}
      onChange={(next) => {
        sent.push(next)
        setPrizes(next)
      }}
    />
  )
}

const sum = (container: HTMLElement) =>
  [...container.querySelectorAll("p")].find((item) => item.textContent?.startsWith("Cộng"))?.textContent ?? ""

test("the fields add up what the places, every match of the plan and the awards pay", async () => {
  const sent: PrizeLine[][] = []
  const { container, unmount } = await render(<Fields start={plan} sent={sent} />)
  // Three group matches each split 30 between their teams, whatever the score.
  assert.match(sum(container), /theo hạng 100 \+ theo kết quả trận 90 \+ giải cá nhân 5 = 195/)
  assert.match(container.textContent ?? "", /3 trận trong lịch · cả bảng 90/)

  // A win 2-0 paid more than a 2-1 makes what the matches pay a range.
  const winner = container.querySelector<HTMLInputElement>('input[aria-label="Đội thắng 2–0 nhận"]')!
  await type(winner, "40")
  assert.deepEqual(
    sent.at(-1)!.find((line) => line.score === "2-0"),
    { stageCode: "GROUP", leg: null, score: "2-0", amount: 40 },
  )
  assert.match(sum(container), /theo kết quả trận 90–120/)
  await unmount()
})

test("a new table pays the scores a match of the next stage ends with, nothing until they are typed", async () => {
  const sent: PrizeLine[][] = []
  const { container, unmount } = await render(<Fields start={plan} sent={sent} />)
  await click(button("Thêm bảng theo kết quả trận", container))
  assert.deepEqual(
    sent
      .at(-1)!
      .filter((line) => line.stageCode === "FINAL")
      .map((line) => [line.score, line.amount]),
    [
      ["3-0", 0],
      ["0-3", 0],
      ["3-1", 0],
      ["1-3", 0],
      ["3-2", 0],
      ["2-3", 0],
    ],
  )
  assert.ok(container.querySelector('input[aria-label="Đội thua 2–3 nhận"]'))
  // Dropping it leaves the lines as they were.
  await click(button("Bỏ bảng tiền theo kết quả trận của Chung kết", container))
  assert.deepEqual(sent.at(-1), plan.prizes)
  await unmount()
})
