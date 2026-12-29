import assert from "node:assert/strict"
import { test, type TestContext } from "node:test"
import type { CommunityProfile } from "@aov/community-contracts"
import { answerMediaQueries, button, choose, click, type, waitFor } from "./fixtures/dom"
import { game, match } from "./fixtures/match-records"
import { recordingCounts, tournamentRow } from "./fixtures/tournament-list-data"
import { tournamentHub } from "./fixtures/tournament-hub"

const hub = await tournamentHub()
const { state } = hub

const text = (element: Element | null | undefined) => element?.textContent ?? ""
const hrefs = (scope: ParentNode) => [...scope.querySelectorAll("a")].map((link) => link.getAttribute("href"))
const LEAGUE = ["Premier League Mùa Đông 2026", "Premier League Mùa Xuân 2026", "Premier League 2025"]

/** The seasons of one circuit beside the cups of none. */
function league(circuitPageId = "pl") {
  state.rows = [...state.rows, ...LEAGUE.map((name) => tournamentRow(name, name, { year: Number(name.slice(-4)) }))]
  state.plans = LEAGUE.map((id) => ({ id, entrants: 8, matches: 4, circuit: "Premier League", circuitPageId }))
}
/** Cup B is on, with one match played and nothing recorded of it. */
function running() {
  state.rows[1] = tournamentRow("b", "Cup B", { status: "ONGOING", startsOn: "2020-01-01", endsOn: "2099-01-01" })
  state.plans = [{ id: "b", entrants: 2, matches: 4 }]
  state.played = [{ tournamentId: "b", teams: 2, matches: 4, played: 1 }]
  state.series = [match([3, 0])]
  state.games = [game(1, "a"), game(2, "a"), game(3, "a")]
}

test("the seasons of a circuit stand under their years with how much of each is recorded", async () => {
  league()
  state.recorded = [
    recordingCounts(LEAGUE[0]!, { games: 10, result: 10, picks: 10, mvp: 10, players: 5 }),
    recordingCounts(LEAGUE[2]!, { games: 8, missing: 2 }),
  ]
  await hub.open()
  await waitFor(() => /%/.test(text(hub.season(LEAGUE[0]!))), "The counts arrive")
  assert.match(text(hub.season(LEAGUE[0]!)), /^Đông.*50%$/)
  assert.match(text(hub.season(LEAGUE[1]!)), /^Xuân.*–$/, "a season without games measures nothing")
  assert.equal(text(hub.season(LEAGUE[2]!)), "0%", "the only season of its year needs no name")
  const line = hub.season(LEAGUE[0]!)!.closest(".smx-row")!
  assert.equal(text(line.querySelector("h3")), "Premier League")
  assert.equal(line.querySelectorAll(".smx-season").length, 3)
})

test("a circuit with a drawn mark heads its line with it", async () => {
  league("apl")
  state.circuitPages = [{ id: "apl", code: "arena-of-valor-premier-league", kind: "CIRCUIT" } as CommunityProfile]
  await hub.open()
  const line = hub.season(LEAGUE[0]!)!.closest(".smx-row")!
  await waitFor(() => line.querySelector(".smx-circuit svg path"), "The circuit's mark is drawn")
})

test("a season is a link to its tournament, so it opens in a new tab as any link does", async () => {
  await hub.open()
  assert.equal(hub.season("Cup A")!.getAttribute("href"), "/tournaments/a")
  await click(hub.season("Cup B"))
  assert.equal(hub.address(), "/tournaments/b")
})

test("measuring one part takes a season to the games that lack it", async () => {
  state.recorded = [recordingCounts("b", { games: 4, players: 1 })]
  await hub.open()
  await choose(hub.view(), "players")
  await waitFor(() => text(hub.season("Cup B")) === "25%", "The shares measure the players")
  assert.equal(hub.season("Cup B")!.getAttribute("href"), "/tournaments/b?step=record&show=players")
  assert.equal(hub.address(), "/tournaments?measure=players")
})

test("a main event and its wildcard stand in one block, each with its own share", async () => {
  state.rows.push(tournamentRow("wild", "Cup B - Wildcard", { parentTournamentId: "b" }))
  state.recorded = [recordingCounts("b", { games: 4, players: 4 }), recordingCounts("wild", { games: 4, players: 1 })]
  await hub.open("/tournaments?measure=players")
  await waitFor(() => /%/.test(text(hub.season("Cup B"))), "The counts arrive")
  const block = document.querySelector<HTMLElement>('[role="group"][aria-label="Cup B và các phần"]')!
  assert.deepEqual([...block.querySelectorAll(".smx-season")].map(text), ["Giải chính100%", "Wildcard25%"])
  assert.equal(hub.season("Cup B - Wildcard")!.getAttribute("href"), "/tournaments/wild?step=record&show=players")
  assert.equal(document.querySelectorAll(".smx-row").length, 4, "a part has no line of its own")
})

test("a main event with many parts keeps those without games behind a button", async () => {
  for (const [id, name] of Object.entries({ show: "Show Match", asia: "Asia - Myanmar", west: "West", north: "North" }))
    state.rows.push(tournamentRow(id, `Cup B - ${name}`, { parentTournamentId: "b" }))
  state.recorded = ["asia", "west", "north"].map((id) => recordingCounts(id, { games: 2 }))
  await hub.open()
  const labels = () => [...document.querySelectorAll(".smx-event .smx-label")].map(text)
  await waitFor(() => labels()[1] === "Myanmar", "The counts arrive")
  assert.deepEqual(labels(), ["Giải chính", "Myanmar", "North"])
  await click(button("+2 phần"))
  assert.deepEqual(labels(), ["Giải chính", "Myanmar", "North", "West", "Show Match"])
  await click(button("Thu gọn"))
  assert.equal(labels().length, 3)
})

test("a season tells what it lacks when the pointer or the focus rests on it", async () => {
  state.recorded = [recordingCounts("b", { games: 20, picks: 20, players: 5, changed: 3 })]
  state.rows.push(tournamentRow("part", "Cup B - Wildcard", { parentTournamentId: "b" }))
  await hub.open()
  await waitFor(() => /%/.test(text(hub.season("Cup B"))), "The counts arrive")
  hub.season("Cup B")!.focus()
  const glance = await waitFor(() => document.querySelector(".sgl"), "The season tells more")
  assert.match(text(glance), /20 ván.*1 phần/)
  const part = (name: string) => [...glance.querySelectorAll("li")].find((row) => text(row).startsWith(name))!
  assert.ok(part("Cấm chọn").querySelector('[aria-label="Đủ"]'))
  assert.match(text(part("Tuyển thủ")), /25%/)
  assert.deepEqual(hrefs(part("Tuyển thủ")), ["/tournaments/b?step=record&show=players"])
  assert.ok(
    hrefs(glance).includes("/tournaments/b?step=record&show=CHANGED"),
    "games to publish again are a press away",
  )
  assert.ok(hrefs(glance).includes("/tournaments/b?step=record&show=MISSING"), "so is what is not recorded")
})

test("on a phone a tap tells what a season lacks and offers to open it", async () => {
  answerMediaQueries(hub.window, (query) => query.includes("max-width"))
  await hub.open()
  await click(hub.season("Cup A"), "the season")
  const sheet = await waitFor(() => document.querySelector<HTMLElement>('[role="dialog"]'), "The sheet opens")
  assert.equal(hub.address(), "/tournaments")
  await click([...sheet.querySelectorAll("a")].find((link) => text(link) === "Mở giải"))
  assert.equal(hub.address(), "/tournaments/a")
})

test("what is on leads the page with the game to record next", async () => {
  running()
  await hub.open()
  const [now] = hub.strips()
  assert.match(text(now), /Đang diễn ra.*Cup B.*1 \/ 4 trận có kết quả/)
  const next = await waitFor(
    () => [...now!.querySelectorAll("a")].find((link) => /Ghi ván tiếp theo/.test(text(link))),
    "The next game is found",
  )
  assert.match(text(next), /AZU gặp CRI, ván 1$/)
  assert.match(next.getAttribute("href")!, /^\/tournaments\/b\/matches\/s\?edit=1&game=g1/)
})

test("a reader sees what is on without a way to record it", async () => {
  running()
  state.capabilities = ["tournament:read"]
  await hub.open()
  assert.deepEqual(hrefs(hub.strips()[0]!), ["/tournaments/b", "/tournaments/b?step=schedule"])
  assert.equal(button("Tạo giải đấu"), undefined)
})

test("a status the dates contradict is set right by one press, and the message takes it back", async () => {
  const { toast } = await import("sonner")
  state.rows[0] = tournamentRow("a", "Cup A", { startsOn: "2020-01-01", endsOn: "2020-01-02", status: "UPCOMING" })
  await hub.open()
  assert.match(text(hub.strips()[0]), /Cup A.*Lịch đã hết/)
  await click(button("Đổi thành đã kết thúc"))
  await waitFor(() => state.saved.length === 1, "The status is saved")
  await waitFor(() => !hub.strips().length, "The line goes")

  const told = toast.getHistory().at(-1) as { action?: { onClick: () => void } }
  told.action!.onClick()
  await waitFor(() => state.saved.length === 2, "The old status is back")
  assert.deepEqual(state.saved, [
    ["a", "FINISHED"],
    ["a", "UPCOMING"],
  ])
})

/** A winter still to come of the circuit, with its women's event as a part of it. */
function winter() {
  league()
  const winter = { status: "ANNOUNCED", expectedFrom: "2099-08", expectedUntil: "2099-11", year: 2099 } as const
  state.rows.push(
    tournamentRow("winter", "Premier League Mùa Đông 2099", { ...winter, division: "OPEN" }),
    tournamentRow("women", "Premier League Mùa Đông 2099 - Women", { ...winter, parentTournamentId: "winter" }),
  )
  state.plans.push({ id: "winter", entrants: 0, matches: 0, circuit: "Premier League", circuitPageId: "pl" })
}
const coming = () => document.querySelector<HTMLElement>('[aria-label="Giải sắp tới"]')!

/** The page read on another day, so that what is still to come does not change as the real days pass. */
const on = (t: TestContext, day: string) => t.mock.timers.enable({ apis: ["Date"], now: new Date(`${day}T05:00:00Z`) })

test("what is still to come stands by month under its circuit's name, its parts beside it", async (t) => {
  on(t, "2098-12-28")
  winter()
  await hub.open()
  assert.equal(text(coming().querySelector("h2")), "Tháng 8/2099còn 7 tháng")
  assert.deepEqual([...coming().querySelectorAll(".cmg-name")].map(text), ["Premier League", "Premier League Women"])
  assert.deepEqual(hrefs(coming()), ["/tournaments/winter", "/tournaments/women"])
  assert.equal(hub.strips().length, 0, "it takes no line of its own")
  assert.equal(text(hub.season("Premier League Mùa Đông 2099")), "ĐôngT8", "the table tells when it begins too")
})

test("the tournaments of another game stand in their months with its tag, and tell about themselves without a page", async (t) => {
  on(t, "2027-02-01")
  winter()
  await hub.open()
  assert.deepEqual(
    [...coming().querySelectorAll("section")].slice(0, 2).map((month) => text(month)),
    ["Tháng 7còn 5 thángKWCHoK", "Tháng 12KICHoK"],
    "what is over is gone",
  )
  await click(coming().querySelector("button"), "the world cup")
  const card = await waitFor(() => document.querySelector(".smx-glance"), "The card opens")
  assert.match(text(card), /^KWC 2027.*Giải của Honor of Kings.*Dự kiến tháng 7\/2027.*Chưa có trang$/)
  assert.deepEqual(hrefs(card), [])
})

test("on a phone a tap on what is still to come tells about it and leads to its teams and format", async (t) => {
  on(t, "2098-12-28")
  winter()
  answerMediaQueries(hub.window, (query) => query.includes("max-width"))
  await hub.open()
  await click(coming().querySelector("button"), "the winter")
  const sheet = await waitFor(() => document.querySelector<HTMLElement>('[role="dialog"]'), "The sheet opens")
  assert.match(text(sheet), /Đã công bố.*Dự kiến tháng 8 – 11\/2099.*Giải mở rộng/)
  assert.deepEqual(hrefs(sheet), [
    "/tournaments/winter",
    "/tournaments/winter?step=teams",
    "/tournaments/winter?step=format",
  ])
})

test("past three contradictions the rest wait behind one line that lists them all", async () => {
  state.rows = state.rows.map(({ id, content }) =>
    tournamentRow(id, content.name, { status: "ONGOING", startsOn: "2020-01-01", endsOn: "2020-01-02" }),
  )
  await hub.open()
  assert.equal(hub.strips().length, 4)
  await click(button("1 giải khác có trạng thái sai lịch"))
  assert.equal(hub.address(), "/tournaments?work=CONFLICT")
  assert.equal(document.querySelectorAll(".tre-row").length, 4)
})

test("a search turns the years into a list, kept in the address while typing", async () => {
  state.rows.push(tournamentRow("part", "Cup B - Wildcard", { parentTournamentId: "b" }))
  running()
  await hub.open()
  await type(hub.search(), "wildcard")
  await waitFor(() => hub.address() === "/tournaments?q=wildcard", "The address follows")
  assert.equal(hub.historyAction(), "REPLACE")
  assert.equal(hub.season("Cup A"), undefined)
  assert.equal(hub.strips().length, 0, "only what was searched for is shown")
  assert.ok(hrefs(hub.result("Cup B")!).includes("/tournaments/part"), "the part it names is a link of its own")
})

test("a search that finds nothing says so", async () => {
  await hub.open("/tournaments?q=zzz")
  assert.match(text(document.body), /Không có giải nào khớp “zzz”/)
})

test("the page offers only the kinds of work something waits for, with how many", async () => {
  state.recorded = [recordingCounts("a", { games: 2 }), recordingCounts("b", { games: 2, missing: 1 })]
  await hub.open()
  const kinds = () => [...hub.view().querySelectorAll('[label="Giải cần làm"] option')].map((option) => text(option))
  await waitFor(() => kinds().length > 0, "The counts arrive")
  assert.deepEqual(kinds(), ["Thiếu ván so với tỷ số (1)", "Chưa công khai (3)"])
  await choose(hub.view(), "MISSING")
  await waitFor(() => hub.result("Cup B"), "The one that lacks a game is listed")
  assert.equal(hub.result("Cup A"), undefined)
})
