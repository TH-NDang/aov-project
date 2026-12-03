import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { Fight, GameContent, Side } from "@aov/community-contracts"
import { readTimeline } from "../src/features/esports/model/timeline-io"
import { click, flush, render, type, withDom } from "./fixtures/dom"
import { deskOf, recordedGame, selection, type DeskOptions } from "./fixtures/esports-desk"
import { popoverGlobals } from "./fixtures/esports-ui"

withDom({ url: "http://localhost:5175/tournaments/t/matches/s", globals: popoverGlobals })

const { MomentsTool } = await import("../src/features/esports/pages/tools/moments-tool")
const { deleteMoment, moveMoment, saveMoment } = await import("../src/features/esports/pages/tools/moment-actions")
const { saveFight } = await import("../src/features/esports/pages/tools/fight-actions")

const objective = (
  id: string,
  atSeconds: number,
  side: "BLUE" | "RED",
  kind: "TURRET" | "ABYSSAL_DRAGON" = "TURRET",
) => ({
  id,
  atSeconds,
  kind: "OBJECTIVE" as const,
  side,
  objective: kind,
})
const withMoments = (...events: NonNullable<GameContent["timeline"]>["events"]) =>
  recordedGame({ timeline: { pauses: [], events } })
const fight = (
  id: string,
  fromSeconds: number,
  toSeconds: number,
  favoured: Side | null,
  more: Partial<Fight> = {},
) => ({
  id,
  fromSeconds,
  toSeconds,
  favoured,
  highlight: false,
  ...more,
})
const withFights = (fights: Fight[], ...events: NonNullable<GameContent["timeline"]>["events"]) =>
  recordedGame({ timeline: { pauses: [], events, fights } })

async function tool(options: DeskOptions = {}) {
  const desk = deskOf(options)
  await render(<desk.kept.Host>{(current) => <MomentsTool desk={current} />}</desk.kept.Host>)
  return desk.kept
}
const key = (objective: string, side: "BLUE" | "RED") =>
  document.querySelector<HTMLButtonElement>(`.esp-pad-key[data-objective="${objective}"][data-side="${side}"]`)!
const named = (label: string) =>
  [...document.querySelectorAll<HTMLElement>("button, a")].find(
    (entry) => entry.textContent?.trim() === label || entry.getAttribute("aria-label") === label,
  )
const row = (id: string) => document.querySelector<HTMLElement>(`[data-event="${id}"]`)!

test("a key records the objective of its side at the second on screen, and says so", async () => {
  const kept = await tool({ at: 4158.9 })
  await click(key("TURRET", "RED"))
  const [event] = readTimeline(kept.content())
  assert.deepEqual(
    { ...event, id: "" },
    { id: "", kind: "OBJECTIVE", at: 440, side: "RED", objective: "TURRET", by: undefined, note: undefined },
    "1:09:18 of the video is 7:20 of game 2",
  )
  assert.equal(kept.changes.at(-1)?.text, "Đã ghi Trụ của CRI lúc 7:20")
})

test("the count of a key is the one at the playhead", async () => {
  const kept = await tool({ content: withMoments(objective("a", 100, "BLUE"), objective("b", 600, "BLUE")) })
  assert.equal(key("TURRET", "BLUE").querySelector("b")?.textContent, "1")
  await act(async () => kept.play(3718 + 700))
  assert.equal(key("TURRET", "BLUE").querySelector("b")?.textContent, "2")
})

test("the same key pressed again at once is one press; another key is another", async () => {
  const kept = await tool()
  await click(key("TURRET", "RED"))
  await click(key("TURRET", "RED"))
  assert.equal(kept.changes.length, 1)
  await click(key("TURRET", "BLUE"))
  assert.equal(kept.changes.length, 2)
})

test("outside the game nothing is recorded and a press says why", async () => {
  const kept = await tool({ at: 4800 })
  assert.equal(key("TURRET", "BLUE").getAttribute("aria-disabled"), "true")
  await click(key("TURRET", "BLUE"))
  assert.equal(kept.changes.length, 0)
  assert.equal(kept.said.at(-1), "Video đang ở ngoài ván 2.")
})

test("before 0:00 a press says that the game has not started", async () => {
  const kept = await tool({ at: 3600 })
  await click(key("ABYSSAL_DRAGON", "RED"))
  assert.equal(kept.said.at(-1), "Ván 2 chưa vào trận.")
  const unplaced = deskOf({ content: recordedGame({ sourceTimestampSeconds: undefined }) })
  const { momentRefusal } = await import("../src/features/esports/pages/tools/moment-actions")
  assert.equal(momentRefusal(unplaced), "Ván 2 chưa vào trận.")
})

test("a recorded objective is taken back by the undo", async () => {
  const kept = await tool()
  await click(key("TURRET", "RED"))
  await act(async () => kept.undo())
  assert.deepEqual(readTimeline(kept.content()), [])
})

test("the selected moment moves a second at a time, and presses add up", async () => {
  const kept = await tool({ content: withMoments(objective("a", 381, "BLUE", "ABYSSAL_DRAGON")), activeId: "a" })
  await act(async () => {
    named("+1 giây")!.click()
    named("+1 giây")!.click()
  })
  await flush()
  assert.equal(readTimeline(kept.content())[0]?.at, 383)
  assert.equal(kept.changes[0]?.text, "Đã dời Rồng của AZU: 6:21 → 6:22")
  await click(named("−1 giây"))
  assert.equal(readTimeline(kept.content())[0]?.at, 382)
})

test("a moment never moves past the end of its game", async () => {
  const desk = deskOf({ content: withMoments(objective("a", 800, "BLUE")) })
  moveMoment(desk, readTimeline(desk.entry.content)[0]!, 900)
  await flush()
  assert.equal(readTimeline(desk.kept.content())[0]?.at, 802)
})

test("a deleted moment is gone at once and comes back with the undo", async () => {
  const kept = await tool({ content: withMoments(objective("a", 381, "BLUE", "ABYSSAL_DRAGON")), activeId: "a" })
  await click(named("Xóa"))
  assert.deepEqual(readTimeline(kept.content()), [])
  assert.equal(kept.changes.at(-1)?.text, "Đã xóa Rồng của AZU lúc 6:21")
  await act(async () => kept.undo())
  assert.equal(readTimeline(kept.content())[0]?.id, "a")
})

test("an item that comes back never takes the place of the player's next one", async () => {
  const buy = (name: string, atSeconds: number) => ({
    atSeconds,
    type: "BUY" as const,
    item: selection(name),
    toSlot: 1,
  })
  const content = recordedGame()
  content.sides[0]!.participants[0]!.equipmentEvents = [buy("Kiếm ngắn", 60), buy("Gươm Loki", 300)]
  const desk = deskOf({ content })
  const [first] = readTimeline(desk.entry.content)
  deleteMoment(desk, first!)
  await flush()
  await desk.kept.undo()
  assert.deepEqual(
    desk.kept.content().sides[0]!.participants[0]!.equipmentEvents.map((event) => event.item?.name),
    ["Kiếm ngắn", "Gươm Loki"],
  )
})

test("the form of a purchase keeps what it does not ask for", async () => {
  const content = recordedGame()
  const bought = {
    atSeconds: 60,
    type: "UPGRADE" as const,
    item: selection("Gươm Loki"),
    replacedItem: selection("Kiếm ngắn"),
    fromSlot: 2,
    toSlot: 1,
  }
  content.sides[0]!.participants[0]!.equipmentEvents = [bought]
  const [editing] = readTimeline(content)
  const kept = await tool({ content, form: { editing: editing! } })
  await type(document.querySelector<HTMLInputElement>('input[aria-label="Ghi chú"]')!, "Nhìn từ bảng đồ")
  await click(named("Cập nhật"))
  await flush()
  assert.deepEqual(kept.content().sides[0]!.participants[0]!.equipmentEvents, [{ ...bought, note: "Nhìn từ bảng đồ" }])
})

test("pressing a moment goes there and selects it", async () => {
  const kept = await tool({ content: withMoments(objective("a", 381, "BLUE")) })
  await click(row("a").querySelector("button"))
  assert.deepEqual(kept.seeks, [3718 + 381])
  assert.equal(row("a").dataset.active, "true")
})

test("viewing, the counts stand as a table and a moment only offers its links", async () => {
  await tool({ content: withMoments(objective("a", 381, "BLUE")), activeId: "a", editable: false })
  assert.equal(document.querySelectorAll(".esp-pad-key").length, 0)
  const cells = [...document.querySelectorAll('tr[data-objective="TURRET"] > *')].map((cell) =>
    cell.textContent?.trim(),
  )
  assert.deepEqual(cells, ["1", "Trụ", "0"])
  assert.equal(named("Sửa"), undefined)
  assert.equal(named("Xóa"), undefined)
  assert.ok(named("Chép liên kết"))
  assert.equal(named("Mở trên YouTube")?.getAttribute("href"), "https://www.youtube.com/watch?v=j8AvYygkzm4&t=4099s")
})

test("the filter is offered only where there are two kinds of moments", async () => {
  await tool({ content: withMoments(objective("a", 381, "BLUE")) })
  assert.equal(named("Lọc"), undefined)
})

test("kills and notes recorded before wait folded under the fights, and can still be opened", async () => {
  await tool({
    content: withMoments(objective("a", 381, "BLUE"), {
      id: "n",
      atSeconds: 400,
      kind: "NOTE",
      title: "Pha cướp Rồng",
    }),
  })
  assert.ok(row("a"))
  assert.equal(row("n"), null)
  await click(named("Ghi theo cách cũ: 1 khoảnh khắc"))
  assert.ok(row("n"))
})

test("items stay with the build of their player, out of the fights", async () => {
  const content = withMoments(objective("a", 381, "BLUE"))
  content.sides[0]!.participants[0]!.equipmentEvents = [
    { atSeconds: 60, type: "BUY", item: selection("Kiếm ngắn"), toSlot: 1 },
  ]
  await tool({ content })
  assert.equal(document.querySelectorAll('[data-kind="ITEM"]').length, 0)
  assert.equal(
    [...document.querySelectorAll("button")].some((entry) => entry.textContent?.startsWith("Ghi theo cách cũ")),
    false,
  )
})

test("newest first, the objectives taken outside a fight stand between the fights", async () => {
  const kept = await tool({
    content: withFights(
      [fight("f1", 420, 450, "RED", { blueKills: 0, redKills: 2 })],
      objective("a", 100, "BLUE"),
      objective("b", 600, "RED"),
      objective("c", 448, "RED", "ABYSSAL_DRAGON"),
    ),
  })
  const order = () =>
    [...document.querySelectorAll<HTMLElement>("[data-event], [data-fight]")].map(
      (entry) => entry.dataset.event ?? entry.dataset.fight,
    )
  assert.deepEqual(order(), ["b", "f1", "a"], "the dragon taken during the fight is what the fight won")
  const card = document.querySelector<HTMLElement>('[data-fight="f1"]')!
  assert.match(card.textContent!, /CRI lợi2–0 mạng/)
  assert.match(card.textContent!, /Rồng · CRI/)
  assert.equal(card.dataset.current, "true", "7:20 of the video is inside the fight")
  await act(async () => kept.play(4800))
  assert.equal(card.dataset.current, undefined, "outside the game no fight is going on")
})

test("the form takes the place of the pad, and the list stays", async () => {
  const kept = await tool({ content: withMoments(objective("a", 100, "BLUE")) })
  await click(named("Mục tiêu khác"))
  assert.ok(document.querySelector("form.esp-form"))
  assert.equal(document.querySelectorAll(".esp-pad-key").length, 0)
  assert.ok(row("a"))
  await act(async () =>
    document
      .querySelector("form")!
      .dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
  )
  assert.equal(document.querySelector("form.esp-form"), null)
  assert.equal(kept.changes.length, 0)
})

test("Enter saves the form from anywhere but a button", async () => {
  const kept = await tool({ form: { kind: "OBJECTIVE", side: "RED" } })
  const form = document.querySelector<HTMLFormElement>("form.esp-form")!
  assert.equal(document.activeElement, form, "the form has the focus, so the keys of the video keep working")
  await act(async () => form.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })))
  await flush()
  assert.equal(readTimeline(kept.content())[0]?.kind, "OBJECTIVE")
  assert.equal(kept.changes.at(-1)?.text, "Đã ghi Tà thần của CRI lúc 7:20")
})

test("a refused save brings back the form with what was typed", async () => {
  const desk = deskOf()
  desk.kept.refuse(true)
  let form: unknown = "closed"
  saveMoment({ ...desk, onForm: (next) => (form = next) }, { id: "n", kind: "NOTE", at: 12, title: "Pha cướp" }, null)
  await flush()
  assert.deepEqual(form, { refused: { id: "n", kind: "NOTE", at: 12, title: "Pha cướp" } })
})

test("a refused edit brings back the form as an edit of the stored moment, with what was typed", async () => {
  const desk = deskOf({ content: withMoments(objective("a", 381, "BLUE")) })
  const [stored] = readTimeline(desk.entry.content)
  desk.kept.refuse(true)
  let form: unknown = "closed"
  saveMoment({ ...desk, onForm: (next) => (form = next) }, { ...stored!, at: 390 }, stored!)
  await flush()
  assert.deepEqual(form, { editing: stored, refused: { ...stored!, at: 390 } })
})

test("an edited moment goes back to what it was", async () => {
  const desk = deskOf({ content: withMoments(objective("a", 381, "BLUE")) })
  const [stored] = readTimeline(desk.entry.content)
  saveMoment(desk, { ...stored!, at: 390 }, stored!)
  await flush()
  assert.equal(readTimeline(desk.kept.content())[0]?.at, 390)
  await desk.kept.undo()
  assert.equal(readTimeline(desk.kept.content())[0]?.at, 381)
})

const fightForm = () => document.querySelector<HTMLFormElement>("form.esp-fight-form")
const board = (label: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
const startsWith = (text: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((entry) => entry.textContent?.startsWith(text))

test("one press starts a fight at the second on screen, the next ends it and opens its form", async () => {
  const kept = await tool({ at: 4158.6 })
  await click(document.querySelector(".esp-fight-start"))
  assert.match(document.querySelector(".esp-fight-bar")!.textContent!, /Đang ghi giao tranh 1từ 7:20/)
  await act(async () => kept.play(4158.6 + 25))
  assert.match(document.querySelector(".esp-fight-bar")!.textContent!, /được 0:25/)
  await click(startsWith("Kết thúc"))
  const form = fightForm()!
  assert.deepEqual(
    [...form.querySelectorAll<HTMLInputElement>(".esp-fight-time input")].map((input) => input.value),
    ["1:09:18", "1:09:43"],
    "the form shows the video times it was pressed at",
  )
  assert.equal(startsWith("Lưu giao tranh")!.disabled, true, "who came out ahead is the one thing it needs")
  await click(form.querySelector('.esp-fight-side[data-side="BLUE"]'))
  await click(named("Hang Rồng"))
  assert.equal(named("Hang Rồng")!.getAttribute("aria-pressed"), "true")
  assert.deepEqual(
    [board("AZU lúc bắt đầu").value, board("CRI lúc bắt đầu").value],
    ["0", "0"],
    "the first fight starts from an empty scoreboard",
  )
  assert.match(form.textContent!, /đầu ván/)
  await click(named("Tua video tới lúc bắt đầu để xem tỉ số"))
  assert.deepEqual(kept.seeks, [4158], "the scoreboard is read where the fight began")
  await type(board("AZU lúc bắt đầu"), "3")
  await type(board("CRI lúc bắt đầu"), "2")
  await type(board("AZU lúc kết thúc"), "5")
  assert.match(form.textContent!, /Gõ đủ tỉ số của hai đội lúc kết thúc/)
  assert.equal(startsWith("Lưu giao tranh")!.disabled, true, "half a scoreboard is not saved")
  await type(board("CRI lúc kết thúc"), "2")
  assert.match(form.textContent!, /Giao tranh này: AZU 2 – 0 CRI mạng/)
  await click(startsWith("Lưu giao tranh"))
  await flush()
  assert.deepEqual(kept.content().timeline?.fights, [
    {
      id: kept.content().timeline!.fights![0]!.id,
      fromSeconds: 440,
      toSeconds: 465,
      favoured: "BLUE",
      place: "hang-rong",
      blueKills: 2,
      redKills: 0,
      blueScore: 5,
      redScore: 2,
      highlight: false,
      videoId: null,
      note: null,
    },
  ])
  assert.match(document.querySelector("[data-fight]")!.textContent!, /tỉ số 5–2/)
  assert.equal(kept.changes.at(-1)?.text, "Đã ghi giao tranh lúc 7:20")
  assert.equal(fightForm(), null)
})

test("the scoreboard a fight began from is read in the bar while it goes on, and the form counts its lives from it", async () => {
  const kept = await tool({
    content: withFights([fight("f1", 100, 130, "RED", { blueKills: 1, redKills: 3, blueScore: 4, redScore: 6 })]),
    at: 4158.6,
  })
  await click(document.querySelector(".esp-fight-start"))
  const bar = () => document.querySelector<HTMLElement>(".esp-fight-bar")!
  assert.deepEqual(
    [board("AZU lúc bắt đầu").value, board("CRI lúc bắt đầu").value],
    ["4", "6"],
    "the bar starts from the scoreboard the fight before ended with",
  )
  assert.match(bar().textContent!, /theo giao tranh 1 · sửa nếu khác/)
  await type(board("AZU lúc bắt đầu"), "5")
  await type(board("CRI lúc bắt đầu"), "7x")
  assert.equal(board("CRI lúc bắt đầu").value, "7", "a box of the scoreboard keeps digits alone")
  assert.doesNotMatch(bar().textContent!, /theo giao tranh/, "what was typed is no guess")
  await act(async () => kept.play(4158.6 + 30))
  await click(startsWith("Kết thúc"))
  assert.deepEqual([board("AZU lúc bắt đầu").value, board("CRI lúc bắt đầu").value], ["5", "7"])
  assert.doesNotMatch(fightForm()!.textContent!, /theo giao tranh/)
  await type(board("AZU lúc kết thúc"), "6")
  await type(board("CRI lúc kết thúc"), "10")
  assert.match(fightForm()!.textContent!, /Giao tranh này: AZU 1 – 3 CRI mạng/)
})

test("a fight with no scoreboard to start from asks for it in the bar", async () => {
  await tool({ content: withFights([fight("f1", 100, 130, "RED")]), at: 4158.6 })
  await click(document.querySelector(".esp-fight-start"))
  assert.deepEqual([board("AZU lúc bắt đầu").value, board("CRI lúc bắt đầu").value], ["", ""])
  assert.match(document.querySelector(".esp-fight-bar")!.textContent!, /nhìn màn hình rồi gõ/)
  await click(named("Hủy"))
  assert.equal(document.querySelector('input[aria-label="AZU lúc bắt đầu"]'), null)
})

test("the bar shows the objectives taken since the fight began", async () => {
  const kept = await tool({ at: 4158.6 })
  await click(document.querySelector(".esp-fight-start"))
  const taken = () => document.querySelector<HTMLElement>('.esp-fight-bar [aria-label="Mục tiêu trong giao tranh"]')!
  assert.match(taken().textContent!, /chưa có · ghi ở bảng trên/)
  await act(async () => kept.play(4158.6 + 10))
  await click(key("TURRET", "BLUE"))
  assert.match(taken().textContent!, /Trụ · AZU/)
  assert.doesNotMatch(taken().textContent!, /chưa có/)
})

test("the form puts the lives and objectives of each team under it, and adds an objective the fight won", async () => {
  const kept = await tool({ content: withMoments(objective("t", 445, "BLUE")), at: 4158.6 })
  await click(document.querySelector(".esp-fight-start"))
  await act(async () => kept.play(4158.6 + 20))
  await click(startsWith("Kết thúc"))
  await type(board("AZU lúc kết thúc"), "2")
  await type(board("CRI lúc kết thúc"), "1")
  const side = (code: Side) => fightForm()!.querySelector<HTMLElement>(`.esp-fight-side[data-side="${code}"]`)!
  assert.match(side("BLUE").textContent!, /2 mạng/)
  assert.ok(side("BLUE").querySelector('[title="Trụ"]'), "the turret it took stands under the team")
  assert.match(side("RED").textContent!, /1 mạng/)
  assert.equal(side("RED").querySelector('[title="Rồng"]'), null)
  assert.match(fightForm()!.textContent!, /thêm lúc 7:40/)
  await click(named("Thêm Rồng của CRI"))
  await flush()
  const added = readTimeline(kept.content()).find((event) => event.kind === "OBJECTIVE" && event.side === "RED")
  assert.deepEqual([added?.at, added?.kind === "OBJECTIVE" && added.objective], [460, "ABYSSAL_DRAGON"])
  assert.equal(kept.changes.at(-1)?.text, "Đã ghi Rồng của CRI lúc 7:40")
  assert.ok(side("RED").querySelector('[title="Rồng"]'))
  assert.ok(fightForm(), "the form stays open")
  await click(named("Xóa Rồng của CRI lúc 7:40"))
  await flush()
  assert.equal(readTimeline(kept.content()).length, 1)
})

test("a fight nobody died in is saved as a trade in one press, and its card says so", async () => {
  const kept = await tool({
    content: withFights([fight("f1", 100, 130, "RED", { blueKills: 1, redKills: 3, blueScore: 4, redScore: 6 })]),
    at: 4158.6,
  })
  await click(document.querySelector(".esp-fight-start"))
  await act(async () => kept.play(4158.6 + 15))
  await click(startsWith("Kết thúc"))
  await click(named("Không ai chết"))
  assert.deepEqual([board("AZU lúc kết thúc").value, board("CRI lúc kết thúc").value], ["4", "6"])
  assert.equal(named("Không ai chết")!.getAttribute("aria-pressed"), "true")
  assert.equal(fightForm()!.querySelector('.esp-fight-side[aria-pressed="true"]')!.textContent, "Cân")
  assert.match(fightForm()!.textContent!, /Không ai chết, không mục tiêu nào\./)
  await click(startsWith("Lưu giao tranh"))
  await flush()
  const saved = kept.content().timeline!.fights!.find((entry) => entry.id !== "f1")!
  assert.deepEqual(
    [saved.favoured, saved.blueKills, saved.redKills, saved.blueScore, saved.redScore],
    [null, 0, 0, 4, 6],
  )
  const card = document.querySelector<HTMLElement>(`[data-fight="${saved.id}"]`)!
  assert.equal(card.dataset.trade, "true")
  assert.match(card.textContent!, /Trao đổi chiêukhông ai chết/)
})

test("nobody died leaves who came out ahead to choose when an objective fell, and a second press takes it back", async () => {
  const kept = await tool({ content: withMoments(objective("t", 445, "BLUE")), at: 4158.6 })
  await click(document.querySelector(".esp-fight-start"))
  await act(async () => kept.play(4158.6 + 20))
  await click(startsWith("Kết thúc"))
  await click(named("Không ai chết"))
  assert.equal(fightForm()!.querySelector('.esp-fight-side[aria-pressed="true"]'), null)
  assert.match(fightForm()!.textContent!, /Không ai chết\./)
  await click(named("Không ai chết"))
  assert.deepEqual([board("AZU lúc kết thúc").value, board("CRI lúc kết thúc").value], ["", ""])
  await type(board("AZU lúc bắt đầu"), "")
  assert.equal(named("Không ai chết")!.hasAttribute("disabled"), true, "it needs the scoreboard the fight began with")
})

test("a fight ends only after it began", async () => {
  const kept = await tool({ at: 4158 })
  await click(document.querySelector(".esp-fight-start"))
  await click(startsWith("Kết thúc"))
  assert.equal(fightForm(), null)
  assert.equal(kept.said.at(-1), "Giao tranh bắt đầu lúc ▸1:09:18: cho video chạy qua mốc đó rồi bấm kết thúc.")
  await click(named("Hủy"))
  assert.ok(document.querySelector(".esp-fight-start"))
})

test("a game without a video takes its fights at typed game times", async () => {
  const kept = await tool({ videoId: null })
  await click(startsWith("Thêm giao tranh"))
  const [from, to] = fightForm()!.querySelectorAll<HTMLInputElement>(".esp-fight-time input")
  await type(from!, "7:00")
  await type(to!, "6:50")
  assert.match(fightForm()!.textContent!, /Lúc kết thúc phải sau lúc bắt đầu/)
  await type(to!, "7:30")
  await click(fightForm()!.querySelector(".esp-fight-side:not([data-side])"))
  await click(startsWith("Lưu giao tranh"))
  await flush()
  const [stored] = kept.content().timeline!.fights!
  assert.deepEqual([stored?.fromSeconds, stored?.toSeconds, stored?.favoured], [420, 450, null], "Cân is no side")
})

test("a fight is edited in its form and goes back to what it was", async () => {
  const kept = await tool({
    content: withFights([fight("f1", 420, 450, "RED", { highlight: true, videoId: "R5rCsGqDJIg" })]),
    activeId: "f1",
  })
  const card = document.querySelector<HTMLElement>('[data-fight="f1"]')!
  assert.equal(card.dataset.highlight, "true")
  assert.equal(
    card.querySelector<HTMLAnchorElement>(".esp-fight-short")?.href,
    "https://www.youtube.com/shorts/R5rCsGqDJIg",
  )
  await click(named("Sửa"))
  assert.match(fightForm()!.getAttribute("aria-label")!, /Sửa giao tranh 1/)
  await click(fightForm()!.querySelector('.esp-fight-side[data-side="BLUE"]'))
  await click(named("Cập nhật"))
  await flush()
  assert.equal(kept.content().timeline?.fights?.[0]?.favoured, "BLUE")
  assert.equal(kept.content().timeline?.fights?.[0]?.videoId, "R5rCsGqDJIg", "what the form did not change stays")
  await act(async () => kept.undo())
  assert.equal(kept.content().timeline?.fights?.[0]?.favoured, "RED")
})

test("a later fight starts from the scoreboard the fight before it ended with", async () => {
  const kept = await tool({
    content: withFights([fight("f1", 100, 130, "RED", { blueKills: 1, redKills: 3, blueScore: 4, redScore: 6 })]),
    at: 4158.6,
  })
  await click(document.querySelector(".esp-fight-start"))
  await act(async () => kept.play(4158.6 + 20))
  await click(startsWith("Kết thúc"))
  assert.deepEqual([board("AZU lúc bắt đầu").value, board("CRI lúc bắt đầu").value], ["4", "6"])
  assert.match(fightForm()!.textContent!, /theo giao tranh 1/)
  await type(board("AZU lúc kết thúc"), "3")
  await type(board("CRI lúc kết thúc"), "9")
  assert.match(fightForm()!.textContent!, /Tỉ số lúc kết thúc nhỏ hơn lúc bắt đầu/)
  await type(board("AZU lúc kết thúc"), "5")
  assert.match(fightForm()!.textContent!, /Giao tranh này: AZU 1 – 3 CRI mạng/)
})

test("a fight counted before the scoreboard keeps its lives until the scoreboard is read", async () => {
  const kept = await tool({
    content: withFights([fight("f1", 420, 450, "RED", { blueKills: 2, redKills: 1 })]),
    activeId: "f1",
  })
  await click(named("Sửa"))
  assert.match(fightForm()!.textContent!, /Đang giữ 2–1 mạng đã đếm/)
  await click(named("Cập nhật"))
  await flush()
  const [stored] = kept.content().timeline!.fights!
  assert.deepEqual([stored?.blueKills, stored?.redKills, stored?.blueScore], [2, 1, null])
})

test("places are chosen by side of the map, each with its icon and its whole name", async () => {
  await tool({ videoId: null })
  await click(startsWith("Thêm giao tranh"))
  const groups = [...fightForm()!.querySelectorAll<HTMLElement>(".esp-place-group")]
  assert.deepEqual(
    groups.map((group) => group.getAttribute("aria-label")),
    ["Phía Caesar", "Giữa", "Phía Rồng"],
  )
  const caesar = [...groups[0]!.querySelectorAll<HTMLButtonElement>("button")]
  assert.deepEqual(
    caesar.map((button) => [button.getAttribute("aria-label"), button.textContent]),
    [
      ["Đường Caesar", "Đường Caesar"],
      ["Rừng xanh phía Caesar", "Rừng xanh"],
      ["Hang Caesar", "Hang Caesar"],
      ["Rừng đỏ phía Caesar", "Rừng đỏ"],
    ],
  )
  assert.equal(caesar.filter((button) => button.querySelector(".esp-place-icon")).length, 4)
})

test("a refused fight comes back in its form with what was chosen", async () => {
  const desk = deskOf()
  desk.kept.refuse(true)
  let form: unknown = "closed"
  const refused = fight("f9", 420, 450, "BLUE")
  saveFight({ ...desk, onForm: (next) => (form = next) }, refused, null)
  await flush()
  assert.deepEqual(form, { fight: { refused } })
})

test("objectives and moments written later keep the fights", async () => {
  const kept = await tool({ content: withFights([fight("f1", 420, 450, "RED")]) })
  await click(key("TURRET", "RED"))
  assert.equal(kept.content().timeline?.fights?.length, 1)
})
