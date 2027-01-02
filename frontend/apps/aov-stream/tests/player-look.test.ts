import assert from "node:assert/strict"
import { test } from "node:test"
import { readLook, TALL_LOOK, USUAL_LOOK, writeLook, type PlayerLook } from "../src/lib/player-look.ts"
import { readWatch, watchQuery } from "../src/lib/watch-routes.ts"

const written = (look: PlayerLook) => {
  const query = new URLSearchParams()
  writeLook(query, look)
  return decodeURIComponent(query.toString())
}
const read = (search: string) => readLook(new URLSearchParams(search))

test("a link says of its picture only what is not as usual", () => {
  assert.equal(written(USUAL_LOOK), "")
  assert.equal(written({ ...USUAL_LOOK, parts: ["emblems", "spell"] }), "", "whatever the order of the choices")
  assert.equal(written({ ...USUAL_LOOK, parts: [] }), "show=items")
  assert.equal(
    written({ skin: "yue-1", parts: ["order", "spell"], names: ["items"] }),
    "skin=yue-1&show=spell,order&names=items",
  )
  assert.equal(written(TALL_LOOK), "show=spell,emblems,arcana,order&names=items,spell,emblems")
})

test("a look is read as it was written, and what nobody knows is left out", () => {
  for (const look of [TALL_LOOK, { ...USUAL_LOOK, parts: [] }, { ...USUAL_LOOK, skin: "yue-1" }])
    assert.deepEqual(read(written(look)), look)
  assert.equal(read(""), undefined)
  assert.equal(read("show=spell,emblems"), undefined)
  assert.equal(read("skin=%3Cb%3E&names=gold"), undefined)
  assert.deepEqual(read("show=gold,order"), { ...USUAL_LOOK, parts: ["order"] })
})

test("the address of a player carries the look of their picture; nothing else has one", () => {
  const look: PlayerLook = { ...USUAL_LOOK, skin: "yue-1" }
  const query = watchQuery({ game: 3, player: "p1", look })
  assert.equal(query, "game=3&player=p1&skin=yue-1")
  assert.deepEqual(readWatch(query), { game: 3, at: null, second: null, player: "p1", look })
  assert.equal(watchQuery({ game: 3, fight: 404, look }), "game=3&fight=404")
  assert.deepEqual(readWatch("game=3&skin=yue-1"), { game: 3, at: null, second: null })
})
