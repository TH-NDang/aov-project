import assert from "node:assert/strict"
import { test } from "node:test"
import { skinHeroes } from "../src/features/channel-videos/skin-heroes"
import type { VideoSubject } from "../src/features/videos/video-model"

const skin = (id: string, name: string, ...aliases: string[]): VideoSubject => ({
  kind: "SKIN",
  id,
  key: name,
  code: name,
  name,
  aliases,
})
const read = skinHeroes([
  skin("airi", "Bạch Kiemono"),
  skin("quillen", "Đảo Thiên Đường", "Paradise Island"),
  skin("violet", "Tiệc Bãi Biển"),
  skin("aoi", "Tiệc Bãi Biển"),
  skin("murad", "Siêu Việt"),
  skin("butterfly", "Siêu Việt 2.0"),
  skin("omen", "Samurai"),
])

test("a skin's name in a title says who wears it, whatever its case, and so do its other names", () => {
  assert.deepEqual(read("TRANG PHỤC ĐẢO THIÊN ĐƯỜNG | Garena Liên Quân Mobile"), ["quillen"])
  assert.deepEqual(read("Paradise Island skin preview"), ["quillen"])
})

test("a name several heroes share, a single word, and a part of a word say nothing", () => {
  assert.deepEqual(read("Tiệc Bãi Biển trở lại"), [])
  assert.deepEqual(read("Samurai đã đến"), [])
  assert.deepEqual(read("Bạch Kiemonologue"), [])
})

test("a longer name wins over the shorter one inside it", () => {
  assert.deepEqual(read("Siêu Việt 2.0 ra mắt"), ["butterfly"])
})

test("heroes come in the order the title names their skins, each once", () => {
  assert.deepEqual(read("Đảo Thiên Đường gặp Bạch Kiemono, rồi lại Đảo Thiên Đường"), ["quillen", "airi"])
})
