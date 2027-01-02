import assert from "node:assert/strict"
import { test } from "node:test"
import type { SharedStat, StatNumbers } from "../src/lib/hero-stat-analysis.ts"
import { enchantmentGifts } from "../src/features/warehouse/build/enchantment-stats.ts"
import {
  growsWithMagic,
  loadoutChanges,
  loadoutMoments,
  loadoutShares,
  loadoutStats,
  type Loadout,
  type LoadoutItem,
} from "../src/features/warehouse/build/loadout-stats.ts"
import { statsPastLimit } from "../src/lib/stat-limits/past-limit.ts"

const point = (statKey: string, baseValue: number, growthPerLevel?: number): StatNumbers => ({
  statKey,
  baseValue,
  growthPerLevel,
  unit: "POINT",
})
const rules: SharedStat[] = [
  { statKey: "ABILITY_POWER", unit: "POINT", baseValue: 0 },
  { statKey: "BONUS_ATTACK_SPEED", unit: "PERCENT", baseValue: 0, capValue: 200 },
  { statKey: "COOLDOWN_REDUCTION", unit: "PERCENT", baseValue: 0, capValue: 40 },
  { statKey: "CRITICAL_CHANCE", unit: "PERCENT", baseValue: 0, capValue: 100 },
  { statKey: "CRITICAL_DAMAGE", unit: "PERCENT", baseValue: 200 },
  { statKey: "ARMOR_PIERCE", unit: "POINT", baseValue: 0, percentValue: 0 },
  { statKey: "MOVEMENT_SPEED", unit: "POINT", baseValue: null, capValue: 800 },
  { statKey: "TENACITY", unit: "PERCENT", baseValue: 0, capValue: 60 },
]
const stats = [
  point("HP", 3000, 200),
  point("ARMOR", 100, 20),
  point("ATTACK_DAMAGE", 170, 10),
  point("MOVEMENT_SPEED", 360),
  point("MAX_RESOURCE", 440, 95),
]
const item = (code: string, given: [string, number, string?][], effects: LoadoutItem["effects"] = []): LoadoutItem => ({
  code,
  stats: given.map(([key, value, unit]) => ({ key, value, unit: unit ?? null })),
  effects,
})
const loadout = (part: Partial<Loadout>): Loadout => ({
  level: 15,
  hero: { stats, magic: false },
  rules,
  items: [],
  arcana: [],
  ...part,
})
const read = (part: Partial<Loadout>, key: string) => loadoutStats(loadout(part)).find((stat) => stat.key === key)

const steelBoots = item(
  "boots",
  [["armor", 110]],
  [{ key: "speed", activation: "PASSIVE", unique: true, grants: [{ stat: "movement-speed", value: 60 }] }],
)

test("a stat is the hero's own at the level with what the items and the arcana add", () => {
  const items = [item("sword", [["physical-attack", 100]]), null, item("sword", [["physical-attack", 100]])]
  const attack = read({ items, arcana: [{ key: "physical-attack", value: 32.5, unit: null }] }, "ATTACK_DAMAGE")!
  assert.equal(attack.base, 310)
  assert.equal(attack.value, 542)
  assert.deepEqual(
    attack.sources.map(({ from, count, amount }) => [from, count, amount]),
    [
      ["hero", 1, 310],
      ["item", 2, 200],
      ["arcana", 1, 32.5],
    ],
  )
  assert.equal(read({ items, level: 1 }, "ATTACK_DAMAGE")!.value, 370)
})

test("a stat nothing gives is left out, and so is critical damage while the build cannot crit", () => {
  assert.deepEqual(
    loadoutStats(loadout({})).map((stat) => stat.key),
    ["HP", "ARMOR", "MOVEMENT_SPEED", "MAX_RESOURCE", "ATTACK_DAMAGE"],
  )
  assert.equal(read({ items: [item("bow", [["critical-chance", 10, "%"]])] }, "CRITICAL_DAMAGE")!.value, 200)
})

test("armor reads with the share of damage it blocks once the build is on", () => {
  const armor = read({ items: [steelBoots] }, "ARMOR")!
  assert.equal(armor.value, 490)
  assert.equal(armor.percent, 44.9)
})

test("a percent of movement speed raises the hero's speed and the boots' together", () => {
  const items = [steelBoots, item("cloak", [["movement-speed", 5, "%"]])]
  assert.equal(read({ items }, "MOVEMENT_SPEED")!.value, 441)
})

test("a stat stops at the most a hero reaches in a match and says so", () => {
  const items = [1, 2, 3].map((at) => item(`book-${at}`, [["cooldown-reduction", 20, "%"]]))
  const cooldown = read({ items }, "COOLDOWN_REDUCTION")!
  assert.equal(cooldown.value, 40)
  assert.deepEqual([cooldown.limit, cooldown.wasted], [40, 20])
  assert.equal(read({ items: items.slice(0, 2) }, "COOLDOWN_REDUCTION")!.wasted, 0)
})

test("a stat only items give stops at its cap too, and a hero who uses the rest keeps it", () => {
  const boots = item("firm-boots", [["tenacity", 35, "%"]])
  const resistance = read({ items: [boots, item("plate", [["tenacity", 35, "%"]])] }, "tenacity")!
  assert.deepEqual([resistance.value, resistance.limit, resistance.wasted], [60, 60, 10])
  const items = [item("bow", [["critical-chance", 120, "%"]])]
  assert.deepEqual([read({ items }, "CRITICAL_CHANCE")!.value, read({ items }, "CRITICAL_CHANCE")!.wasted], [100, 20])
  const elsu = { stats, magic: false, pastLimit: statsPastLimit("elsu") }
  const chance = read({ items, hero: elsu }, "CRITICAL_CHANCE")!
  assert.deepEqual([chance.value, chance.limit, chance.wasted], [120, null, 0])
})

test("a unique effect carried by two items counts once, where it gives the most", () => {
  const pierce = (value: number) => [
    {
      key: "pierce",
      activation: "PASSIVE" as const,
      unique: true,
      grants: [{ stat: "armor-penetration", value, unit: "%" }],
    },
  ]
  const items = [item("light", [], pierce(10)), item("heavy", [], pierce(35))]
  const stat = read({ items, arcana: [{ key: "armor-penetration", value: 85.6, unit: null }] }, "ARMOR_PIERCE")!
  assert.equal(stat.value, 85)
  assert.equal(stat.percent, 35)
  assert.deepEqual(
    stat.sources.map((source) => source.item),
    ["heavy", undefined],
  )
})

test("an effect that grows with the hero follows the level, and an adaptive one the hero's kit", () => {
  const stone = item(
    "stone",
    [],
    [
      {
        key: "bond",
        activation: "PASSIVE",
        grants: [
          { stat: "adaptive-attack", value: 32, maxValue: 60, growth: "LEVEL" },
          { stat: "max-health", value: 400, maxValue: 820, growth: "LEVEL" },
        ],
      },
    ],
  )
  assert.equal(read({ items: [stone] }, "HP")!.value, 5800 + 820)
  assert.equal(read({ items: [stone], level: 1 }, "HP")!.value, 3400)
  assert.equal(read({ items: [stone] }, "ATTACK_DAMAGE")!.value, 370)
  assert.equal(read({ items: [stone], hero: { stats, magic: true } }, "ABILITY_POWER")!.value, 120)
  assert.equal(read({ items: [stone], hero: undefined }, "adaptive-attack")!.value, 60)
})

test("an effect that grows with another stat reads it with the whole build on, up to its cap", () => {
  const crown = item(
    "crown",
    [["magic-attack", 200]],
    [{ key: "spells", activation: "PASSIVE", unique: true, grants: [{ stat: "magic-attack", value: 35, unit: "%" }] }],
  )
  const ring = item(
    "ring",
    [["magic-attack", 100]],
    [
      {
        key: "ice",
        activation: "PASSIVE",
        unique: true,
        grants: [{ stat: "armor", scalings: [{ source: "MAGIC_ATTACK", value: 50, unit: "%" }], cap: 230 }],
      },
    ],
  )
  assert.equal(read({ items: [ring] }, "ARMOR")!.value, 430)
  assert.equal(read({ items: [ring, crown] }, "ABILITY_POWER")!.value, 405)
  assert.equal(read({ items: [ring, crown] }, "ARMOR")!.value, 380 + 202)
  assert.equal(read({ items: [ring, crown, crown] }, "ARMOR")!.value, 380 + 230)
})

test("what an effect gives for a while stays out of the sums and is listed apart, stacks in full, actives not at all", () => {
  const items = [
    item(
      "bow",
      [],
      [
        {
          key: "drain",
          activation: "ACTIVE",
          cooldownSeconds: 60,
          grants: [{ stat: "physical-lifesteal", value: 60, unit: "%", durationSeconds: 3 }],
        },
      ],
    ),
    item(
      "orb",
      [],
      [
        {
          key: "lasting",
          activation: "PASSIVE",
          maxStacks: 10,
          grants: [{ stat: "max-health", value: 120, growth: "STACK" }],
        },
        { key: "cuong-bao", activation: "PASSIVE", grants: [{ stat: "movement-speed", value: 10, unit: "%" }] },
      ],
    ),
  ]
  assert.equal(read({ items }, "HP")!.value, 5800)
  assert.equal(read({ items }, "MOVEMENT_SPEED")!.value, 360)
  assert.equal(read({ items }, "PHYSICAL_LIFESTEAL")?.value ?? 0, 0)
  assert.deepEqual(
    loadoutMoments(items, 15).map(({ item, stat, amount, when, seconds }) => [item, stat, amount, when, seconds]),
    [
      ["orb", "max-health", 1200, "STACKS", null],
      ["orb", "movement-speed", 10, "TRIGGER", null],
    ],
  )
})

test("mana from items counts only for a hero whose resource grows with the level", () => {
  const items = [item("gem", [["max-mana", 300]])]
  assert.equal(read({ items }, "MAX_RESOURCE")!.value, 1770 + 300)
  assert.equal(read({ items, hero: { stats: [point("MAX_RESOURCE", 100)], magic: false } }, "MAX_RESOURCE"), undefined)
})

test("without a hero the sums are what the build gives, points and percent apart", () => {
  const items = [steelBoots, item("cloak", [["movement-speed", 5, "%"]])]
  const speed = read({ items, hero: undefined }, "MOVEMENT_SPEED")!
  assert.deepEqual([speed.base, speed.value, speed.percent], [null, 60, 5])
  assert.equal(read({ items, hero: undefined }, "ARMOR")!.percent, null)
})

test("a kit grows with ability power when more of its skills do, a mage's also when they are even", () => {
  const kit = (attack: number, magic: number, roles: string[] = []) => ({
    roles,
    attackScaling: Array.from({ length: attack }, String),
    magicScaling: Array.from({ length: magic }, String),
  })
  assert.equal(growsWithMagic(kit(1, 3)), true)
  assert.equal(growsWithMagic(kit(2, 2)), false)
  assert.equal(growsWithMagic(kit(2, 2, ["MAGE"])), true)
  assert.equal(growsWithMagic(undefined), false)
})

test("the changes between two builds name only the stats that move", () => {
  const before = loadoutStats(loadout({ items: [steelBoots] }))
  const after = loadoutStats(loadout({ items: [item("sword", [["physical-attack", 100]])] }))
  assert.deepEqual(
    [...loadoutChanges(before, after)].map(([key, change]) => [key, change.value]),
    [
      ["ARMOR", -110],
      ["MOVEMENT_SPEED", -60],
      ["ATTACK_DAMAGE", 100],
    ],
  )
})

test("critical damage shown with the first critical chance counts as no change of its own", () => {
  const before = loadoutStats(loadout({}))
  const after = loadoutStats(loadout({ items: [item("bow", [["critical-chance", 10, "%"]])] }))
  assert.deepEqual([...loadoutChanges(before, after)], [["CRITICAL_CHANCE", { value: 10, percent: 0 }]])
})

test("an enchantment that simply gives a stat adds what its text says at the last level", () => {
  assert.deepEqual(
    enchantmentGifts("cuong-cong", "Gain 10–38 Attack Damage and 15–57 Ability Power.").map((gift) => gift.amount),
    [38, 57],
  )
  assert.deepEqual(
    enchantmentGifts("co-thu", "Nhận được 12.5% kháng hiệu ứng.").map(({ amount, percent }) => [amount, percent]),
    [[12.5, true]],
  )
  // One amount stands for both kinds of pierce.
  assert.deepEqual(
    enchantmentGifts("xuyen-tam", "Nhận 18–60 xuyên giáp/xuyên giáp phép.").map((gift) => [gift.stat, gift.amount]),
    [
      ["armor-penetration", 60],
      ["magic-penetration", 60],
    ],
  )
})

test("an enchantment that works at moments, or whose text no longer reads as known, gives nothing", () => {
  assert.deepEqual(enchantmentGifts("am-kich", "Gây thêm 20% sát thương trong 3 giây."), [])
  assert.deepEqual(enchantmentGifts("co-thu", "Nhận 12.5% kháng hiệu ứng trong 3 giây."), [])
  assert.deepEqual(enchantmentGifts("co-thu", null), [])
})

test("an enchantment that raises what the items give reads the items alone", () => {
  const blessing = {
    code: "bi-quyet",
    gifts: enchantmentGifts("bi-quyet", "Gain an extra 16% Critical Chance and 8% more Ability Power from items."),
  }
  const items = [item("staff", [["magic-attack", 200]]), item("crown", [["magic-attack", 35, "%"]])]
  const arcana = [{ key: "magic-attack", value: 50, unit: null }]
  const power = read({ items, arcana, enchantments: [blessing] }, "ABILITY_POWER")!
  assert.equal(power.value, Math.floor((200 + 16 + 50) * 1.35))
  assert.equal(power.sources.find((source) => source.from === "enchantment")!.amount, 16)
  assert.equal(read({ enchantments: [blessing] }, "CRITICAL_CHANCE")!.value, 16)
})

test("each part of the build adds up on its own, points and percents apart", () => {
  const items = [steelBoots, item("cloak", [["movement-speed", 5, "%"]]), item("plate", [["armor", 90]])]
  const whole = loadoutStats(loadout({ items, arcana: [{ key: "movement-speed", value: 10, unit: "%" }] }))
  const read = (from: Parameters<typeof loadoutShares>[1]) =>
    loadoutShares(whole, from).map(({ key, amount, percent }) => [key, amount, percent])
  assert.deepEqual(read(["item", "effect"]), [
    ["ARMOR", 200, 0],
    ["MOVEMENT_SPEED", 60, 5],
  ])
  assert.deepEqual(read(["arcana"]), [["MOVEMENT_SPEED", 0, 10]])
  assert.deepEqual(read(["enchantment"]), [])
})
