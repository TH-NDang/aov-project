import assert from "node:assert/strict"
import { test } from "node:test"
import type { PublishedGame } from "@aov/community-contracts"
import { gameCardPath, gameCardStamp, killsOf, momentMeta, sharedGame } from "../src/lib/seo/moment-meta.ts"
import { readWatch } from "../src/lib/watch-routes.ts"
import { sharedGameOf } from "./fixtures/shared-game.ts"

const shared = (search: string, game: PublishedGame = sharedGameOf(), locale = "vi-VN") =>
  sharedGame(game, readWatch(search)!, locale)
const meta = (search: string, game?: PublishedGame, locale = "vi-VN") =>
  momentMeta(shared(search, game, locale), { locale })

test("a link to a player's build tells whose it is, on what hero, in which game and how that went", () => {
  const vi = meta("?game=3&player=p1")
  assert.equal(vi.title, "Build Yue của SLEEPY (AAA), ván 3 AAA gặp BBB")
  assert.equal(
    vi.description,
    "Chung kết tổng, Giải <thử>: BBB thắng ván này sau 26:21. Trang bị: Giày, Kiếm. Phụ trợ: Tốc biến.",
  )
  assert.equal(vi.sharedPath, "/matches/series?game=3&player=p1")
  assert.equal(meta("?game=3&player=p1", undefined, "en-US").title, "SLEEPY's Yue build (AAA), game 3 of AAA vs BBB")
  const scored = sharedGameOf({ mid: { stats: { kills: 3, deaths: 1, assists: 9 } } as never })
  assert.match(meta("?game=3&player=p1", scored).description!, /KDA 3\/1\/9\. Trang bị/)
})

test("a seat without a name is the team's, and is linked by its side and lane", () => {
  const unnamed = meta("?game=3&player=red-support")
  assert.equal(unnamed.title, "Build Alice của AAA, ván 3 AAA gặp BBB")
  assert.equal(unnamed.sharedPath, "/matches/series?game=3&player=red-support")
})

test("a link to a teamfight tells when it was, who came out ahead, what it took and the kills after it", () => {
  const vi = meta("?game=3&fight=404")
  assert.equal(vi.title, "Giao tranh 6:44: BBB thắng 2–1, ván 3 AAA gặp BBB")
  assert.match(vi.description!, /Từ 6:44 đến 7:00 ở hang Rồng, AAA /i)
  assert.match(vi.description!, /Tỉ số mạng sau giao tranh AAA 1–3 BBB\. BBB thắng ván này sau 26:21\.$/)
  // The link keeps the second the fight begins at today, whichever second near it was asked for.
  assert.equal(meta("?game=3&fight=430").sharedPath, "/matches/series?game=3&fight=404")
})

test("a game tells who won it and its kills; a second of it, that the link plays from there", () => {
  const whole = meta("?game=3")
  assert.equal(whole.title, "Ván 3: BBB thắng AAA sau 26:21")
  assert.match(whole.description!, /Mạng hạ gục AAA 8–11 BBB/)
  const at = meta("?game=3&at=333")
  assert.equal(at.title, "Ván 3 AAA gặp BBB, từ 5:33")
  assert.equal(at.sharedPath, "/matches/series?game=3&at=333")
  assert.equal(meta("?game=3&at=-90").title, "Ván 3 AAA gặp BBB, từ lúc cấm chọn")
})

test("a link to somebody the game does not have is one to the game", () => {
  assert.equal(meta("?game=3&player=p9").sharedPath, "/matches/series?game=3")
  assert.equal(meta("?game=3&fight=900").sharedPath, "/matches/series?game=3")
})

test("the kills of a game come from its statistics, or from a fight that ended it, and from no earlier one", () => {
  assert.deepEqual(killsOf(shared("?game=3")), { A: 8, B: 11 })
  const open = sharedGameOf()
  open.content.timeline!.fights = open.content.timeline!.fights!.slice(0, 1)
  assert.equal(killsOf(shared("?game=3", open)), null, "the board of minute 7 is not the game's")
  const counted = sharedGameOf()
  counted.content.sides.forEach((side, index) => Object.assign(side, { stats: { kills: [12, 9][index] } }))
  assert.deepEqual(killsOf(shared("?game=3", counted)), { A: 9, B: 12 })
})

test("a picture's address changes with what it shows and when the game is published again, not with a second", () => {
  const path = (search: string, game?: PublishedGame) => gameCardPath(shared(search, game), "vi")
  const stamp = gameCardStamp(sharedGameOf())
  assert.equal(path("?game=3"), `/share/game/vi/series/3.jpg?v=${stamp}`)
  assert.equal(path("?game=3&at=333"), path("?game=3"))
  assert.equal(path("?game=3&player=p1"), `/share/game/vi/series/3.jpg?player=p1&v=${stamp}`)
  assert.equal(path("?game=3&fight=404"), `/share/game/vi/series/3.jpg?fight=404&v=${stamp}`)
  const dressed = shared("?game=3&player=p1&skin=yue-1&names=items")
  assert.equal(gameCardPath(dressed, "vi"), `/share/game/vi/series/3.jpg?player=p1&skin=yue-1&names=items&v=${stamp}`)
  assert.match(gameCardPath(dressed, "vi", true), /&names=items&tall=1&v=/)
  assert.equal(
    momentMeta(dressed, { locale: "vi-VN" }).sharedPath,
    "/matches/series?game=3&player=p1&skin=yue-1&names=items",
  )
  assert.notEqual(path("?game=3", { ...sharedGameOf(), publishedAt: "2026-07-12T00:00:00Z" }), path("?game=3"))
})
