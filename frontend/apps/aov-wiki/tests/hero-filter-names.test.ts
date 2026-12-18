import assert from "node:assert/strict"
import { test } from "node:test"
import {
  HERO_CHANGE,
  HERO_POSITIONS,
  HERO_ROLES,
  heroOptionShort,
  localizedHeroOptions,
} from "../src/lib/hero-classifications.ts"

const shorts = (options: Parameters<typeof localizedHeroOptions>[0], locale: string) =>
  localizedHeroOptions(options, locale).map(heroOptionShort)

test("a lane under its mark on a tile goes by the short name players use", () => {
  assert.deepEqual(shorts(HERO_POSITIONS, "vi-VN"), ["Caesar", "Đi rừng", "Giữa", "Rồng", "Hỗ trợ"])
  assert.deepEqual(shorts(HERO_POSITIONS, "en"), ["Slayer", "Jungle", "Mid", "Dragon", "Roam"])
})

test("a choice without a short name keeps its full name on a tile", () => {
  assert.deepEqual(shorts(HERO_ROLES, "vi-VN"), ["Đỡ đòn", "Đấu sĩ", "Sát thủ", "Pháp sư", "Xạ thủ", "Trợ thủ"])
  assert.deepEqual(shorts(HERO_CHANGE, "vi-VN"), ["Mới đổi"])
})
