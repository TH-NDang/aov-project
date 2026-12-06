import assert from "node:assert/strict"
import { test } from "node:test"
import { FIGHT_PLACES, fightPlace, placeIcons, placeName } from "../src/lib/fight-places.ts"

test("every fight place has its own code, a name in both languages and a shape on the map", () => {
  assert.equal(new Set(FIGHT_PLACES.map((place) => place.code)).size, FIGHT_PLACES.length)
  for (const place of FIGHT_PLACES) {
    assert.ok(place.name && place.en && place.short, place.code)
    assert.match(place.shape, /^M[\d. LZ]+$/, place.code)
  }
})

test("a place is found by its code; a code of a later map is named by itself", () => {
  assert.equal(fightPlace("hang-rong")?.en, "Abyssal Dragon pit")
  assert.equal(fightPlace("cau-moi"), null)
  assert.equal(fightPlace(null), null)
  assert.equal(placeName("rung-do-caesar"), "Rừng đỏ phía Caesar")
  assert.equal(placeName("cau-moi"), "cau-moi")
})

test("a place shows the game icon of the map object that stands for it; the river has none", () => {
  const content = {
    objects: [
      { code: "rong", iconAssetId: "a-rong" },
      { code: "tru-ngoai", iconAssetId: "a-tru" },
      { code: "nha-chinh", iconAssetId: "a-missing" },
    ],
  }
  const icons = placeIcons(content, { "a-rong": { url: "/rong.png" }, "a-tru": { url: "/tru.png" } })
  assert.equal(icons["hang-rong"], "/rong.png")
  assert.equal(icons["duong-giua"], "/tru.png")
  assert.equal(icons["duong-rong"], "/tru.png")
  assert.equal(icons["nha-xanh"], undefined)
  assert.equal(icons.song, undefined)
})
