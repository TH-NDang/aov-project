import assert from "node:assert/strict"
import test from "node:test"
import {
  ARCANA_SYMBOLS,
  arcanaSymbol,
  arcanaSymbolLabel,
  arcanaSymbolOf,
  arcanaSymbolOrder,
  arcanaSymbolRank,
} from "../src/lib/arcana-symbols.ts"
import { compactArcanaName } from "../src/lib/arcana-names.ts"
import { itemStatDefinitionByCode } from "../src/lib/item-description.ts"

const arcana = (color, ...keys) => ({ color, stats: keys.map((key) => ({ key, value: 1 })) })

test("red arcana take their symbol from the attack they give", () => {
  assert.equal(arcanaSymbol(arcana("RED", "critical-chance", "critical-damage")), "crown")
  assert.equal(arcanaSymbol(arcana("RED", "critical-chance")), "crown")
  assert.equal(arcanaSymbol(arcana("RED", "magic-attack", "attack-speed")), "sigil")
  assert.equal(arcanaSymbol(arcana("RED", "armor", "max-health", "attack-speed")), "feather")
  assert.equal(arcanaSymbol(arcana("RED", "critical-chance", "attack-speed")), "feather")
  assert.equal(arcanaSymbol(arcana("RED", "physical-attack", "physical-lifesteal")), "sword")
})

test("purple arcana that heal by hitting carry the drop, before the heart of health", () => {
  assert.equal(arcanaSymbol(arcana("PURPLE", "magic-attack", "magic-lifesteal")), "drop")
  assert.equal(arcanaSymbol(arcana("PURPLE", "physical-lifesteal", "magic-defense")), "drop")
  assert.equal(arcanaSymbol(arcana("PURPLE", "critical-chance", "max-health")), "heart")
  assert.equal(arcanaSymbol(arcana("PURPLE", "max-health", "health-regen-per-five-seconds", "movement-speed")), "heart")
  assert.equal(arcanaSymbol(arcana("PURPLE", "attack-speed", "movement-speed")), "bolt")
})

test("green arcana that cut cooldowns carry the feather, before the sword of armor", () => {
  assert.equal(arcanaSymbol(arcana("GREEN", "armor", "magic-defense", "cooldown-reduction")), "feather")
  assert.equal(arcanaSymbol(arcana("GREEN", "magic-lifesteal", "armor")), "sword")
  assert.equal(arcanaSymbol(arcana("GREEN", "physical-attack", "armor-penetration")), "sword")
  assert.equal(arcanaSymbol(arcana("GREEN", "attack-speed", "magic-penetration")), "sigil")
  assert.equal(arcanaSymbol(arcana("GREEN", "magic-defense")), "sigil")
})

test("older records with camel case stat keys read the same", () => {
  assert.equal(arcanaSymbol(arcana("GREEN", "cooldownReduction")), "feather")
  assert.equal(arcanaSymbol(arcana("PURPLE", "maxHealth")), "heart")
  assert.equal(arcanaSymbol(arcana("GREEN", "armorPierce")), "sword")
  assert.equal(arcanaSymbol(arcana("PURPLE", "lifesteal")), "drop")
})

test("symbols follow the game's order within their color and an unknown one goes last", () => {
  assert.deepEqual(ARCANA_SYMBOLS.RED, ["crown", "sigil", "feather", "sword"])
  assert.equal(arcanaSymbolOrder("PURPLE", "bolt"), 2)
  assert.equal(arcanaSymbolOrder("GREEN", "crown"), 3)
})

test("a group is named by the stats its arcana share, in the reader's language", () => {
  assert.equal(arcanaSymbolLabel("RED", "crown", "vi-VN"), "Tỷ lệ chí mạng")
  assert.equal(arcanaSymbolLabel("PURPLE", "drop", "vi-VN"), "Hút máu / Hút máu phép")
  assert.equal(arcanaSymbolLabel("GREEN", "sword", "en-US"), "Armor / Armor Pierce")
})

test("every arcana of a group has one of the stats its name gives", () => {
  const kinds = [
    ["RED", ["critical-chance", "critical-damage"]],
    ["RED", ["critical-chance"]],
    ["RED", ["magic-attack", "magic-penetration"]],
    ["RED", ["attack-speed", "max-health", "armor"]],
    ["RED", ["attack-speed", "critical-chance"]],
    ["RED", ["physical-attack", "armor-penetration"]],
    ["PURPLE", ["magic-attack", "magic-lifesteal"]],
    ["PURPLE", ["physical-lifesteal", "magic-defense"]],
    ["PURPLE", ["max-health", "health-regen-per-five-seconds", "movement-speed"]],
    ["PURPLE", ["critical-chance", "max-health"]],
    ["PURPLE", ["physical-attack", "movement-speed"]],
    ["PURPLE", ["attack-speed", "movement-speed"]],
    ["GREEN", ["attack-speed", "magic-penetration"]],
    ["GREEN", ["magic-defense"]],
    ["GREEN", ["armor", "magic-defense", "cooldown-reduction"]],
    ["GREEN", ["max-health", "cooldown-reduction"]],
    ["GREEN", ["magic-lifesteal", "armor"]],
    ["GREEN", ["physical-attack", "armor-penetration"]],
  ]
  for (const [color, keys] of kinds) {
    const named = arcanaSymbolLabel(color, arcanaSymbolOf(color, keys), "en-US").split(" / ")
    const own = keys.map((key) => itemStatDefinitionByCode(key).en)
    assert.ok(
      own.some((stat) => named.includes(stat)),
      `${color} ${keys.join("+")} is named ${named.join(" / ")}`,
    )
  }
})

test("arcana whose stats are not known rank after every group", () => {
  assert.equal(arcanaSymbolRank("GREEN", ["cooldown-reduction"]), 1)
  assert.equal(arcanaSymbolRank("GREEN", []), 4)
  assert.equal(arcanaSymbolRank(null, ["armor"]), 4)
  assert.equal(arcanaSymbolOf("GOLD", ["armor"]), null)
})

test("an arcana's name drops the color and tier its group already says", () => {
  assert.equal(compactArcanaName("Đỏ III Công phép/Tốc đánh", "RED", 3), "Công phép / Tốc đánh")
  assert.equal(compactArcanaName("Đỏ II Công phép", "RED", 3), "Đỏ II Công phép")
  assert.equal(compactArcanaName("Ngọc hỗ trợ", "PURPLE", 3), "Ngọc hỗ trợ")
})
