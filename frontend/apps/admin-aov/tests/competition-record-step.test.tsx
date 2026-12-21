import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoryRouter } from "react-router"
import type { DocumentView, GameContent } from "@aov/community-contracts"
import type { Workspace, WorkspaceFocus } from "../src/features/competition/workspace/parts"
import { answerMediaQueries, button, click, render, withDom } from "./fixtures/dom"
import { intersectionHarness } from "./fixtures/intersection-observer"
import { completeGame, match, seat, team } from "./fixtures/match-records"

const { window } = withDom({
  url: "http://localhost:5175/tournaments/t?step=record",
  globals: () => ({ IntersectionObserver: intersectionHarness().Observer }),
})

const { RecordStep } = await import("../src/features/competition/workspace/record-step")

const publishedAt = "2026-09-02T00:00:00Z"
const games: DocumentView<GameContent>[] = [
  { ...completeGame(1, "a"), publishedAt },
  seat(completeGame(2, "b"), "RED", "TOP", { spell: { id: null, name: null } }),
]

/** The step of a tournament whose one match ended 2–1 with two games recorded, and what the step asked of the page. */
async function board(focus: WorkspaceFocus = {}, { canWrite = true, shown = games } = {}) {
  const kept: WorkspaceFocus[] = []
  const ws = {
    entry: { id: "t", content: { tournament: { year: 2026 } } },
    access: { canWrite },
    games: shown,
    series: [match([2, 1])],
    loaded: true,
    plan: { entrants: [{ teamId: "a", status: "ACTIVE" }] },
    focus,
    team,
    keep: (patch: WorkspaceFocus) => kept.push(patch),
    go: () => {},
  } as unknown as Workspace
  await render(
    <MemoryRouter>
      <RecordStep ws={ws} />
    </MemoryRouter>,
  )
  return kept
}
const cell = (words: RegExp) =>
  [...document.querySelectorAll<HTMLAnchorElement>(".rec-cell[aria-label]")].find((link) =>
    words.test(link.getAttribute("aria-label")!),
  )
const rows = () => [...document.querySelectorAll(".rec-board tbody tr")]
const goOn = () => [...document.querySelectorAll("a")].find((link) => link.textContent?.startsWith("Ghi tiếp"))

test("the board has a row for each game, also the one nobody recorded", async () => {
  await board()
  assert.equal(rows().length, 3)
  assert.match(rows()[2]!.textContent!, /Chưa ghi ván 3/)
})

test("a cell opens its game on the step that records the part", async () => {
  await board()
  assert.equal(cell(/^Ván 2, phụ trợ/)?.getAttribute("href"), "/tournaments/t/matches/s?edit=1&game=g2&part=spells")
  assert.equal(cell(/^Ván 2, phụ trợ/)?.textContent, "9/10")
})

test("the head of a column narrows the board to the games that lack the part", async () => {
  const kept = await board()
  await click(button("Phụ trợ: 1/2 ván còn thiếu"))
  assert.deepEqual(kept, [{ show: "spells" }])
})

test("a narrowed board shows those games alone, and the head of the column shows all again", async () => {
  const kept = await board({ show: "spells" })
  assert.equal(rows().length, 1)
  await click(button("Phụ trợ: 1/2 ván còn thiếu"))
  assert.deepEqual(kept, [{ show: undefined }])
})

test("the head of a column says how many games lack the part, and shows a check when none does", async () => {
  await board()
  assert.equal(button("Phụ trợ: 1/2 ván còn thiếu")?.querySelector(".rec-part-count")?.textContent, "1")
  assert.ok(button("Kết quả: mọi ván đã có")?.querySelector(".rec-part-count svg"))
})

test("a published game is marked quietly, a game that waits says what it waits for", async () => {
  await board()
  const states = rows().map((row) => row.querySelector(".rec-state"))
  assert.equal(states[0]?.querySelector(".sr-only")?.textContent, "Đã xuất bản")
  assert.equal(states[1]?.querySelector(".sr-only"), null)
})

test("one button goes on with the next game that needs something, and says which", async () => {
  await board()
  assert.equal(goOn()?.textContent, "Ghi tiếp: phụ trợAZU – CRI, ván 2")
})

test("an account that may not write opens the games to view, with nothing to go on with", async () => {
  await board({}, { canWrite: false })
  assert.equal(goOn(), undefined)
  assert.doesNotMatch(cell(/^Ván 2, phụ trợ/)!.getAttribute("href")!, /edit=1/)
})

test("a match with a score and no game has a row for each number the score counts", async () => {
  await board({}, { shown: [] })
  assert.equal(rows().length, 3)
})

test("a phone lists the games with what each lacks in words", async (t) => {
  answerMediaQueries(window, (query) => query.includes("899.98px"))
  t.after(() => answerMediaQueries(window))
  await board()
  assert.equal(document.querySelector(".rec-board"), null)
  assert.match(document.body.textContent!, /Thiếu video, thứ tự chọn, phụ trợ 9\/10, .*, diễn biến, MVP/)
})
