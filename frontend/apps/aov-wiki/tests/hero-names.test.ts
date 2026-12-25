import assert from "node:assert/strict"
import test from "node:test"
import { everyOtherName, otherHeroNames, type HeroName } from "../src/lib/hero-names.ts"

const named = (locale: string, name: string, ...aliases: string[]): HeroName => ({ locale, name, aliases })

test("lists a hero's other names once each, those of the page's language first", () => {
  const kaine = [
    named("vi-VN", "Kaine", "Batman"),
    named("en-US", "Kaine", "Batman"),
    named("th-TH", "Kaine"),
    named("zh-TW", "凱恩"),
  ]
  assert.deepEqual(otherHeroNames(kaine, "Kaine", "vi-VN"), {
    known: ["Batman"],
    elsewhere: [{ locale: "zh-TW", market: "TW", name: "凱恩" }],
  })

  const wukong = [
    named("vi-VN", "Ngộ Không"),
    named("en-US", "Wukong"),
    named("th-TH", "WuKong"),
    named("zh-TW", "悟空"),
  ]
  assert.deepEqual(everyOtherName(otherHeroNames(wukong, "Ngộ Không", "vi-VN")), ["Wukong", "悟空"])
  assert.deepEqual(otherHeroNames(wukong, "Wukong", "en-US")?.elsewhere[0], {
    locale: "vi-VN",
    market: "VN",
    name: "Ngộ Không",
  })
})

test("takes no other spelling of the same name for another name", () => {
  assert.equal(otherHeroNames([named("vi-VN", "D’Arcy"), named("en-US", "D'Arcy")], "D’Arcy", "vi-VN"), undefined)
  assert.equal(otherHeroNames([named("vi-VN", "Airi", "airi")], "Airi", "vi-VN"), undefined)
  assert.equal(otherHeroNames(undefined, "Airi", "vi-VN"), undefined)
  assert.deepEqual(everyOtherName(undefined), [])
})
