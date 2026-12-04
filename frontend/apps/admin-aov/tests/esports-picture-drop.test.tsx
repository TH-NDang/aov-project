import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import type { ReactNode } from "react"
import type { Lane, PictureKind, Reference } from "@aov/community-contracts"
import type { GameDesk } from "../src/features/esports/pages/game-desk"
import type { PictureThing } from "../src/features/esports/model/picture-reading"
import { answerConfirm, click, render, withDom } from "./fixtures/dom"
import { catalog, deskOf, emptyGame, recordedGame, type DeskOptions } from "./fixtures/esports-desk"
import { popoverGlobals } from "./fixtures/esports-ui"

withDom({ url: "http://localhost:5175/tournaments/t/matches/s", globals: popoverGlobals })
beforeEach(() => localStorage.clear())

const { PictureDropProvider } = await import("../src/features/esports/components/game/picture-drop")
const { PictureTray } = await import("../src/features/esports/components/game/picture-tray")
const { DraftTool } = await import("../src/features/esports/pages/tools/draft-tool")
const { LineupTool } = await import("../src/features/esports/pages/tools/lineup-tool")
const { seatPlayers } = await import("../src/features/esports/pages/tools/seat-player")

const thing = (kind: PictureKind, reference: Reference, y = 0): PictureThing => ({
  key: `${kind}:${reference.id}:${y}`,
  kind,
  reference,
  box: { x: 0, y, width: 20, height: 20 },
  sure: true,
  count: null,
  alternatives: [],
  grey: false,
  lane: null,
  teamId: null,
})
const hero = (name: string) =>
  thing(
    "HERO",
    catalog.heroes.find((entry) => entry.name === name)!,
  )
const spell = (name: string) =>
  thing(
    "SPELL",
    catalog.spells.find((entry) => entry.name === name)!,
  )

/** A tool of the desk with the tray of a reading beside it; `taken` lists what was recorded from it. */
async function withTray(things: PictureThing[], tool: (desk: GameDesk) => ReactNode, options: DeskOptions = {}) {
  const desk = deskOf(options)
  const taken: string[] = []
  await render(
    <PictureDropProvider onTaken={(entry) => taken.push(entry.key)}>
      <PictureTray
        things={things}
        used={new Set()}
        url={null}
        reading={false}
        problem={null}
        missingIcons={0}
        onOpen={() => {}}
        onClose={() => {}}
      />
      <desk.kept.Host>{tool}</desk.kept.Host>
    </PictureDropProvider>,
  )
  return { ...desk.kept, taken }
}
const inTray = (name: string) => document.querySelector<HTMLElement>(`.esp-tray-thing[aria-label="${name}"]`)
const slot = (order: number) => document.querySelector<HTMLElement>(`[data-turn="${order}"]`)
const ready = () => [...document.querySelectorAll("[data-picture-drop]")].length

test("a hero pressed in the tray and then on the next turn is that turn", async () => {
  const kept = await withTray([hero("Keera"), hero("Omen")], (desk) => <DraftTool desk={desk} />, {
    content: emptyGame({ draft: { startSecond: 100, lockedSecond: null, turns: [] } }),
  })
  assert.equal(ready(), 0, "nothing is framed while nothing is held")
  await click(inTray("Keera"), "Keera in the tray")
  assert.equal(inTray("Keera")!.getAttribute("aria-pressed"), "true")
  assert.ok(ready() > 0, "the turns are framed")
  await click(slot(3), "turn 3")
  assert.deepEqual(kept.said, ["Ghi lượt 1 trước."])
  assert.equal(kept.content().draft!.turns.length, 0)

  await click(inTray("Keera"), "Keera in the tray")
  await click(slot(1), "turn 1")
  assert.deepEqual(
    kept.content().draft!.turns.map((turn) => [turn.order, turn.side, turn.hero?.name]),
    [[1, "BLUE", "Keera"]],
  )
  assert.equal(kept.changes.at(-1)?.text, "Đã ghi lượt 1, AZU cấm Keera")
  assert.deepEqual(kept.taken, ["HERO:keera:0"])
  assert.equal(ready(), 0, "the hero was let go")

  await click(inTray("Omen"), "Omen in the tray")
  await click(slot(1), "turn 1 again")
  await answerConfirm("Đổi lượt")
  assert.equal(kept.content().draft!.turns[0]!.hero?.name, "Omen")
})

test("a spell dropped on a player of the line-ups replaces theirs after asking", async () => {
  const kept = await withTray([spell("Trừng trị")], (desk) => <LineupTool desk={desk} target={null} />)
  await click(inTray("Trừng trị"), "the spell in the tray")
  const top = document.querySelector<HTMLElement>('[data-seat="BLUE:TOP"]')
  assert.equal(top?.getAttribute("data-picture-drop"), "ready")
  await click(top, "the blue top laner")
  await answerConfirm("Thay phụ trợ")
  const player = kept.content().sides[0]!.participants[0]!
  assert.equal(player.spell?.name, "Trừng trị")
  assert.match(kept.changes.at(-1)!.text, /^Đã ghi phụ trợ của .+: Trừng trị$/)
  assert.equal(kept.taken.length, 1)
})

test("a hero the team did not pick is sent to the draft", async () => {
  const kept = await withTray([hero("Keera")], (desk) => <LineupTool desk={desk} target={null} />)
  await click(inTray("Keera"), "Keera in the tray")
  await click(document.querySelector('[data-seat="BLUE:MID"]'), "the blue mid laner")
  assert.deepEqual(kept.said, ["Keera chưa có trong lượt chọn của AZU. Thả vào một lượt chọn trước."])
  assert.deepEqual(kept.taken, [])
})

test("an item goes to the items of the player open in the editor, and opens them", async () => {
  const item = thing(
    "ITEM",
    catalog.items.find((entry) => entry.name === "Gươm Loki")!,
  )
  const kept = await withTray([item], (desk) => <LineupTool desk={desk} target={{ seat: "BLUE:TOP", part: "spell" }} />)
  await click(inTray("Gươm Loki"), "the item in the tray")
  const place = (part: string) => document.querySelector<HTMLElement>(`[data-place="${part}"]`)
  assert.equal(place("spell")?.hasAttribute("data-picture-drop"), false, "a spell's place takes no item")
  assert.ok(document.querySelector('[data-ten-seat="RED:MID"][data-picture-drop]'), "every player takes it")
  await click(place("equipment"), "the items of the player")
  assert.deepEqual(
    kept.content().sides[0]!.participants[0]!.build?.map((step) => step.item.name),
    ["Gươm Loki"],
  )
  assert.equal(place("equipment")?.getAttribute("aria-pressed"), "true")
})

/** A player of the fixture roster (`a-MID`, "AZU Mid") as a picture shows them, beside the mark of `seen`. */
const member = (teamId: "a" | "b", lane: Lane, seen: Lane | null = lane): PictureThing => {
  const name = `${teamId === "a" ? "AZU" : "CRI"} ${lane.charAt(0)}${lane.slice(1).toLowerCase()}`
  return { ...thing("PLAYER", { id: `${teamId}-${lane}`, code: "", name }), lane: seen, teamId }
}

test("a player from the picture goes only to a seat of their own team", async () => {
  const game = emptyGame()
  const content = {
    ...game,
    sides: game.sides.map((side) => ({
      ...side,
      participants: side.participants.map((participant) => ({ ...participant, playerId: null })),
    })),
  }
  const kept = await withTray([member("a", "MID")], (desk) => <LineupTool desk={desk} target={null} />, { content })
  await click(inTray("AZU Mid, Đường giữa"), "the player in the tray")
  assert.equal(document.querySelector('[data-seat="RED:MID"]')?.hasAttribute("data-picture-drop"), false)
  await click(document.querySelector('[data-seat="BLUE:MID"]'), "the blue mid seat")
  assert.equal(kept.content().sides[0]!.participants[2]!.playerId, "a-MID")
  assert.deepEqual(kept.taken, ["PLAYER:a-MID:0"])
})

test("a team from the picture dropped on the other side changes the sides over", async () => {
  const team: PictureThing = {
    ...thing("TEAM", { id: "b", code: "", name: "CRI" }),
    teamId: "b",
    team: { id: "b", name: "Crimson", shortName: "CRI" },
  }
  const kept = await withTray([team], (desk) => <DraftTool desk={desk} />, {
    content: emptyGame({ draft: { startSecond: 100, lockedSecond: null, turns: [] } }),
  })
  await click(inTray("CRI"), "the team in the tray")
  await click(document.querySelector('.esp-draft-side[data-side="RED"]'), "its own side")
  assert.deepEqual(kept.said, ["CRI đã ở bên đỏ."])
  await click(inTray("CRI"), "the team in the tray")
  await click(document.querySelector('.esp-draft-side[data-side="BLUE"]'), "the blue side")
  assert.equal(kept.content().sides.find((side) => side.side === "BLUE")?.teamId, "b")
})

test("the players a picture shows with their lanes are seated at once, asking before others leave", async () => {
  let desk: GameDesk | null = null
  const kept = await withTray(
    [],
    (value) => {
      desk = value
      return <LineupTool desk={value} target={null} />
    },
    { content: recordedGame() },
  )
  // The picture shows the blue top and mid players the other way round, and a red player without a lane.
  const done = seatPlayers(desk!, [member("a", "TOP", "MID"), member("a", "MID", "TOP"), member("b", "JUNGLE", null)])
  await answerConfirm("Xếp theo ảnh")
  assert.equal(await done, true)
  const blue = () => kept.content().sides[0]!.participants.map((participant) => participant.playerId)
  assert.deepEqual(blue().slice(0, 3), ["a-MID", "a-JUNGLE", "a-TOP"])
  assert.equal(kept.changes.at(-1)?.text, "Đã xếp 2 tuyển thủ theo ảnh")
  await kept.undo()
  assert.deepEqual(blue().slice(0, 3), ["a-TOP", "a-JUNGLE", "a-MID"])
})
