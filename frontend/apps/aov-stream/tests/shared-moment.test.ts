import assert from "node:assert/strict"
import { test } from "node:test"
import type { PublishedGame } from "@aov/community-contracts"
import { fightNear, findSeat, seatKey } from "../src/lib/shared-moment.ts"
import { participant } from "./fixtures/loadout.ts"

const game = (seats: { player?: string; lane: "TOP" | "MID" }[]) =>
  ({
    content: {
      sides: (["BLUE", "RED"] as const).map((side, index) => ({
        side,
        participants: seats
          .filter((_, seat) => seat % 2 === index)
          .map(({ player, lane }) => participant({ playerId: player ?? null, lane })),
      })),
    },
  }) as unknown as PublishedGame

test("a player is named by their id, and a seat nobody has named by its side and lane", () => {
  const one = game([{ player: "p-1", lane: "TOP" }, { lane: "TOP" }, { lane: "MID" }, { player: "p-2", lane: "MID" }])
  const keys = one.content.sides.flatMap((side) => side.participants.map((seat) => seatKey({ side, seat })))
  assert.deepEqual(keys, ["p-1", "blue-mid", "red-top", "p-2"])
  for (const key of keys) assert.equal(seatKey(findSeat(one, key)!), key)
  for (const key of ["p-9", "red-support", "", null, undefined]) assert.equal(findSeat(one, key), null)
})

test("a link to a seat still finds it once its player has been named", () => {
  const named = game([
    { player: "p-1", lane: "TOP" },
    { player: "p-2", lane: "TOP" },
  ])
  assert.equal(findSeat(named, "red-top")?.seat.playerId, "p-2")
})

test("a second names the fight it is in, else the nearest, and none that began far from it", () => {
  const fights = [
    { id: "a", from: 100, to: 120 },
    { id: "b", from: 150, to: 190 },
    { id: "c", from: 190, to: 210 },
  ]
  const near = (second: number | null | undefined) => fightNear(fights, second)?.id ?? null
  assert.equal(near(100), "a")
  assert.equal(near(115), "a")
  assert.equal(near(130), "a", "nearer to its end than to the next one's beginning")
  assert.equal(near(140), "b")
  assert.equal(near(190), "c", "the one that begins there, and not the one that ends")
  assert.equal(near(255), "c")
  assert.equal(near(256), null)
  assert.equal(near(54), null)
  assert.equal(near(null), null)
  assert.equal(near(undefined), null)
  assert.equal(fightNear([], 100), null)
})
