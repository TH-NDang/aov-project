import assert from "node:assert/strict"
import { test } from "node:test"
import type { PublishedGame } from "@aov/community-contracts"
import {
  BARE_MARK,
  draftRows,
  draftTurns,
  laneDuels,
  settledGamesAt,
  timelineRows,
  trackLanes,
} from "../src/lib/series-model.ts"

const seat = (lane: string, playerId: string | null, hero: string) => ({
  lane,
  playerId,
  hero: { id: hero, name: hero },
})
const game = (number: number, winner: "BLUE" | "RED", blue: object[], extra: object = {}) =>
  ({
    id: `series-${number}`,
    content: {
      seriesId: "series",
      number,
      winner,
      sides: [
        { side: "BLUE", teamId: "a", participants: blue },
        { side: "RED", teamId: "b", participants: [] },
      ],
      ...extra,
    },
  }) as unknown as PublishedGame

test("heroes are listed by player in lane order, a cell for each game", () => {
  const rows = draftRows(
    [
      game(1, "BLUE", [seat("MID", "p2", "Liliana"), seat("TOP", "p1", "Qi")], { mvpPlayerId: "p2" }),
      game(2, "RED", [seat("TOP", "p1", "Yena"), seat("MID", "p9", "Lorion")]),
    ],
    "a",
  )

  assert.deepEqual(
    rows.map((item) => [item.playerId, item.cells.map((cell) => cell && [cell.hero.name, cell.won, cell.mvp])]),
    [
      [
        "p1",
        [
          ["Qi", true, false],
          ["Yena", false, false],
        ],
      ],
      ["p2", [["Liliana", true, true], null]],
      ["p9", [null, ["Lorion", false, false]]],
    ],
  )
})

test("marks of a side that would meet step away from the line, and those apart stay on it", () => {
  const event = (id: string, atSeconds: number, side: string) => ({ id, atSeconds, side, kind: "OBJECTIVE" })
  const events = [event("a", 60, "BLUE"), event("b", 70, "BLUE"), event("c", 70, "RED"), event("d", 500, "BLUE")]
  const lanes = trackLanes(timelineRows(game(1, "BLUE", [], { timeline: { events } })), 1000)

  assert.deepEqual(
    lanes.BLUE.marks.map((mark) => [mark.event.id, mark.share, mark.level]),
    [
      ["a", 0.06, 0],
      ["b", 0.07, 1],
      ["d", 0.5, 0],
    ],
  )
  assert.deepEqual([lanes.BLUE.levels, lanes.RED.levels], [2, 1])
})

test("marks without their times need less room, so more of them stay on the line", () => {
  const event = (id: string, atSeconds: number) => ({ id, atSeconds, side: "BLUE", kind: "OBJECTIVE" })
  const rows = timelineRows(game(1, "BLUE", [], { timeline: { events: [event("a", 100), event("b", 135)] } }))

  assert.equal(trackLanes(rows, 1000).BLUE.levels, 2)
  assert.equal(trackLanes(rows, 1000, BARE_MARK).BLUE.levels, 1)
})

test("lanes nobody is recorded in are left out of the duels", () => {
  const [blue, red] = game(1, "BLUE", [seat("SUPPORT", "p5", "Rouie"), seat("TOP", "p1", "Qi")]).content.sides

  assert.deepEqual(
    laneDuels([blue!, red!]).map((duel) => [duel.lane, duel.a?.playerId, duel.b?.playerId]),
    [
      ["TOP", "p1", undefined],
      ["SUPPORT", "p5", undefined],
    ],
  )
})

test("each hero of a draft is told the turn it was banned or picked at, over the whole draft", () => {
  const turn = (order: number, kind: string, side: string, hero?: { id: string | null; name?: string }) => ({
    order,
    kind,
    side,
    hero,
  })
  const turns = draftTurns(
    game(1, "BLUE", [], {
      draft: {
        turns: [
          turn(1, "BAN", "BLUE", { id: "h-ban" }),
          turn(2, "BAN", "RED", { id: null }),
          turn(3, "BAN", "BLUE", { id: null }),
          turn(4, "BAN", "RED", { id: "h-red-ban" }),
          turn(6, "PICK", "RED", { id: "h-red" }),
          turn(5, "PICK", "BLUE", { id: null, name: "Murad" }),
        ],
      },
    }),
  )
  assert.equal(turns.known, true)
  assert.equal(turns.pick("BLUE", { id: null, name: "Murad" }), 5)
  assert.equal(turns.pick("RED", { id: "h-red" }), 6)
  // A hero is looked for among the turns of its own side only.
  assert.equal(turns.pick("BLUE", { id: "h-red" }), null)
  assert.equal(turns.ban("BLUE", 0, { id: "h-ban" }), 1)
  assert.equal(turns.ban("RED", 1, { id: "h-red-ban" }), 4)
  // A ban nobody saw takes its place among the bans of its side.
  assert.equal(turns.ban("BLUE", 1, null), 3)
  assert.equal(turns.ban("RED", 0, { id: null }), 2)
  // An empty ban never takes the turn of a ban that was seen.
  assert.equal(turns.ban("BLUE", 0, null), null)
})

test("a game whose draft order is not recorded tells no turn", () => {
  const turns = draftTurns(game(1, "BLUE", []))
  assert.equal(turns.known, false)
  assert.equal(turns.pick("BLUE", { id: "h" }), null)
  assert.equal(turns.ban("BLUE", 0, null), null)
})

test("moments come in time order, each with its side, without the kills written down one by one", () => {
  const kill = (atSeconds: number, side: string) => ({
    id: `k${atSeconds}`,
    atSeconds,
    kind: "KILL",
    killer: { side, lane: "MID" },
  })
  const rows = timelineRows(
    game(1, "BLUE", [], {
      timeline: {
        pauses: [],
        events: [
          kill(200, "RED"),
          { id: "n", atSeconds: 220, kind: "NOTE", title: "Đổi đường" },
          kill(90, "BLUE"),
          { id: "o", atSeconds: 150, kind: "OBJECTIVE", side: "RED" },
        ],
      },
    }),
  )

  assert.deepEqual(
    rows.map(({ event: moment, side }) => [moment.id, side]),
    [
      ["o", "RED"],
      ["n", null],
    ],
  )
})

test("games settle a match once their winners decide it, and say when they were last published", () => {
  const played = (number: number, winner: "BLUE" | "RED" | null, publishedAt: string) =>
    ({
      ...game(number, "BLUE", []),
      content: { ...game(number, "BLUE", []).content, winner },
      publishedAt,
    }) as PublishedGame
  const first = played(1, "BLUE", "2026-12-07T10:20:00Z")
  const second = played(2, "BLUE", "2026-12-07T10:55:00Z")
  assert.equal(settledGamesAt([first], 3), null)
  assert.equal(settledGamesAt([first, second], 3), Date.parse("2026-12-07T10:55:00Z"))
  assert.equal(settledGamesAt([first, played(2, null, "2026-12-07T10:55:00Z")], 3), null)
  assert.equal(settledGamesAt([first, played(2, "RED", "2026-12-07T10:55:00Z")], 2), Date.parse("2026-12-07T10:55:00Z"))
  assert.equal(settledGamesAt([], 1), null)
})
