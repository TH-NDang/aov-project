import assert from "node:assert/strict"
import test from "node:test"
import { ARCANA_SYMBOLS, arcanaSymbol, arcanaSymbolOrder } from "../src/lib/arcana-symbols.ts"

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
})

test("symbols follow the game's order within their color and an unknown one goes last", () => {
  assert.deepEqual(ARCANA_SYMBOLS.RED, ["crown", "sigil", "feather", "sword"])
  assert.equal(arcanaSymbolOrder("PURPLE", "bolt"), 2)
  assert.equal(arcanaSymbolOrder("GREEN", "crown"), 3)
})
