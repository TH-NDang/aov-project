import assert from "node:assert/strict"
import { test } from "node:test"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { answerConfirm, button, choose, click, confirmDialog, waitFor } from "./fixtures/dom"
import { onePage, recordingCounts, tournamentRow } from "./fixtures/tournament-list-data"
import { tournamentHub } from "./fixtures/tournament-hub"

const hub = await tournamentHub()
const { state, tournamentApi } = hub
const { ApiError } = await import("../src/lib/api/errors")

/** Every cup, as a search lists them. */
const LIST = "/tournaments?q=cup"
const text = (element: Element | null | undefined) => element?.textContent ?? ""
const box = (name: string) => document.querySelector<HTMLElement>(`[role="checkbox"][aria-label="Chọn ${name}"]`)!
const ticked = () =>
  ["Cup A", "Cup B", "Cup C", "Cup D"].filter((name) => box(name)?.getAttribute("aria-checked") === "true")
const tick = (name: string, shiftKey = false) => hub.press(box(name), { shiftKey })

test("a row opens its tournament, and tells how much is recorded and what waits", async () => {
  state.recorded = [recordingCounts("b", { games: 20, picks: 20, result: 20, changed: 3 })]
  await hub.open(LIST)
  await waitFor(() => /%/.test(text(hub.result("Cup B"))), "The counts arrive")
  const row = hub.result("Cup B")!
  assert.equal(row.querySelector(".tre-name a")!.getAttribute("href"), "/tournaments/b")
  const again = [...row.querySelectorAll("a")].find((link) => /3 ván chờ xuất bản lại/.test(text(link)))
  assert.equal(again?.getAttribute("href"), "/tournaments/b?step=record&show=CHANGED")
})

test("a row tells the share of each part beside its name", async () => {
  state.rows.push(tournamentRow("part", "Cup B - Wildcard", { parentTournamentId: "b" }))
  state.recorded = [recordingCounts("part", { games: 2, result: 2, picks: 2, players: 2, mvp: 2, spells: 2 })]
  await hub.open(LIST)
  const part = () => hub.result("Cup B")!.querySelector('a[href="/tournaments/part"]')
  await waitFor(() => /Wildcard71%/.test(text(part())), "The counts arrive")
})

test("a row tells when readers do not see the tournament on Stream", async () => {
  await hub.open(LIST)
  assert.match(text(hub.result("Cup D")), /Chưa công khai/)
  assert.doesNotMatch(text(hub.result("Cup C")), /Chưa công khai/)
})

test("a reader's list offers neither menus nor boxes, and still tells of a contradiction", async () => {
  state.capabilities = ["tournament:read"]
  state.rows[0] = tournamentRow("a", "Cup A", { startsOn: "2020-01-01", endsOn: "2020-01-02", status: "UPCOMING" })
  await hub.open(LIST)
  assert.equal(document.querySelector('[role="checkbox"]'), null)
  assert.equal(button("Thao tác với Cup A"), undefined)
  assert.equal(button("Đổi thành đã kết thúc"), undefined)
  assert.match(text(hub.result("Cup A")), /Lịch đã hết/)
})

test("a season of a circuit with a drawn mark shows the mark in place of its logo", async () => {
  state.rows.push(tournamentRow("apl-2026", "APL Cup 2026", { logoUrl: "https://img.test/apl-2026.png" }))
  state.plans = [{ id: "apl-2026", entrants: 8, matches: 4, circuit: "APL", circuitPageId: "apl" }]
  state.circuitPages = [{ id: "apl", code: "arena-of-valor-premier-league", kind: "CIRCUIT" }] as never
  await hub.open(LIST)
  await waitFor(() => hub.result("APL Cup 2026")?.querySelector('[role="img"] svg path'), "The mark is drawn")
  assert.equal(hub.result("APL Cup 2026")!.querySelector('img[src^="https://img.test/"]'), null)
})

test("a row's menu starts a new season with the next name", async () => {
  state.rows[1] = tournamentRow("b", "Cup B 2026", { tier: "A" })
  await hub.open(LIST)
  await hub.openMenu(button("Thao tác với Cup B 2026")!)
  await click(hub.menuItem("Nhân bản thành mùa mới"), "duplicate")
  const name = await waitFor(() => document.querySelector<HTMLInputElement>('[role="dialog"] input'), "The form opens")
  assert.equal(name.value, "Cup B 2027")
})

test("a row's menu starts a part of its tournament", async () => {
  await hub.open(LIST)
  await hub.openMenu(button("Thao tác với Cup B")!)
  await click(hub.menuItem("Thêm phần"), "add part")
  const name = await waitFor(() => document.querySelector<HTMLInputElement>('[role="dialog"] input'), "The form opens")
  assert.equal(name.value, "Cup B - ")
})

test("a row's menu moves a tournament to the trash after the check of what uses it", async () => {
  let removed = ""
  tournamentApi.deletionImpact = async (_kind, id) => ({ id, version: 3, deletedAt: null, canDelete: true, usages: [] })
  tournamentApi.remove = async (_kind, entry) => {
    removed = entry.id
    return { ...entry, version: 4, deletedAt: "2026-11-24T00:00:00Z" }
  }
  await hub.open(LIST)
  await hub.openMenu(button("Thao tác với Cup D")!)
  await click(hub.menuItem("Đưa vào thùng rác"), "trash")
  await answerConfirm("Chuyển vào thùng rác")
  await waitFor(() => removed === "d", "The tournament goes to the trash")
})

test("Shift ticks a range and the bar counts it", async () => {
  await hub.open(LIST)
  await tick("Cup B")
  await tick("Cup D", true)
  assert.deepEqual(ticked(), ["Cup B", "Cup C", "Cup D"])
  assert.match(text(document.querySelector('[aria-label="Thao tác với giải đã chọn"]')), /3 giải đã chọn/)
})

test("the box at the top ticks everything found and clears it again", async () => {
  await hub.open(LIST)
  const all = document.querySelector('[aria-label="Chọn mọi giải tìm thấy"]')!
  await click(all)
  assert.equal(ticked().length, 4)
  await click(all)
  assert.equal(ticked().length, 0)
})

test("another kind of work starts with nothing ticked", async () => {
  await hub.open(LIST)
  await tick("Cup B")
  await waitFor(() => hub.view().querySelector('[value="DRAFT"]'), "The counts arrive")
  await choose(hub.view(), "DRAFT")
  await waitFor(() => !hub.result("Cup C"), "The list narrows")
  assert.deepEqual(ticked(), [])
})

test("a bulk status change lists old and new values, then keeps the failed ones ticked with their reason", async () => {
  const { save } = tournamentApi
  tournamentApi.save = (async (
    kind: "tournaments",
    entry: DocumentView<TournamentContent>,
    content: TournamentContent,
  ) => {
    if (entry.id === "c") throw new ApiError({ status: 409, code: "TOURNAMENT_VERSION_CONFLICT" })
    return save(kind, entry, content)
  }) as typeof save
  await hub.open(LIST)
  await tick("Cup B")
  await tick("Cup D", true)
  await hub.openMenu(button("Đổi trạng thái")!)
  await click(hub.menuItem("Đã công bố"), "status")
  const dialog = await waitFor(confirmDialog, "The question opens")
  assert.match(text(dialog), /Cup B.*Đã kết thúc.*Đã công bố.*Cup C.*Cup D/)
  await answerConfirm("Đổi trạng thái")

  const report = await waitFor(() => document.querySelector('[role="alert"]'), "The report shows")
  assert.match(text(report), /Đã đổi trạng thái 2 giải.*Cup C: Dữ liệu đã thay đổi/)
  await waitFor(() => ticked().length === 1, "Only the failed one stays ticked")
  assert.deepEqual(ticked(), ["Cup C"])
})

test("tournaments become parts of a main event, except one that has parts of its own", async () => {
  state.rows.push(tournamentRow("part", "Cup B - Wildcard", { parentTournamentId: "b" }))
  Object.assign(tournamentApi, {
    pick: async () => onePage([tournamentRow("main", "Main Cup")]),
    read: async () => tournamentRow("main", "Main Cup"),
  })
  await hub.open(LIST)
  await tick("Cup B")
  await tick("Cup C", true)
  await click(button("Gắn vào giải chính"))
  await click(await waitFor(() => button("Giải chính: chưa chọn"), "The picker shows"))
  await click(await waitFor(() => button("Main Cup"), "The main event is offered"))
  const dialog = await waitFor(confirmDialog, "The question opens")
  assert.match(text(dialog), /Gắn 1 giải vào Main Cup/)
  assert.match(text(dialog), /Cup B.*Đang có 1 phần/)
  await answerConfirm("Gắn vào giải chính")
  await waitFor(() => state.rows[2]!.content.parentTournamentId === "main", "Cup C becomes a part")
  assert.equal(state.rows[1]!.content.parentTournamentId, undefined)
})

test("a bulk trash leaves out what is still in use and says why", async () => {
  const removed: string[] = []
  tournamentApi.deletionImpact = async (_kind, id) => ({
    id,
    version: 3,
    deletedAt: null,
    canDelete: id !== "d",
    usages: id === "d" ? [{ type: "SERIES", count: 8, adminPath: "/tournaments/d" }] : [],
  })
  tournamentApi.remove = async (_kind, entry) => {
    removed.push(entry.id)
    state.rows = state.rows.filter((row) => row.id !== entry.id)
    return { ...entry, version: 4, deletedAt: "2026-11-24T00:00:00Z" }
  }
  await hub.open(LIST)
  await tick("Cup C")
  await tick("Cup D", true)
  await click(button("Đưa vào thùng rác"))
  const dialog = await waitFor(confirmDialog, "The question opens")
  assert.match(text(dialog), /Cup D.*Trận đấu 8/)
  await answerConfirm("Chuyển vào thùng rác")
  await waitFor(() => document.querySelector('[role="alert"]'), "The report shows")
  assert.deepEqual(removed, ["c"])
  await waitFor(() => !hub.result("Cup C"), "The row leaves the list")
  assert.equal(box("Cup D").getAttribute("aria-checked"), "true")
})
