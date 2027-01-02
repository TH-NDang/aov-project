import assert from "node:assert/strict"
import { test } from "node:test"
import { buildChange, notesByItem, openSwaps, openTrials, roleIn, roleOf } from "../src/lib/machine-build.ts"
import {
  choicesFor,
  effectText,
  habitText,
  planText,
  suitTexts,
  swapText,
  trialText,
  whatItDoes,
} from "../src/lib/machine-build-words.ts"

const names = { item: (id) => id.toUpperCase(), hero: (id) => id }
const pick = (itemId = "bow", extra = {}) => ({
  itemId,
  fresh: false,
  ownCount: 9,
  ownTotal: 10,
  like: [],
  damage: 12,
  toughness: 0,
  sources: [],
  next: [],
  rankBefore: null,
  rankAfter: null,
  ...extra,
})
const made = (extra = {}) => ({
  kit: { basicShare: 70, ranged: true, healthScales: false },
  ownBuilds: 10,
  like: [],
  previous: [],
  picks: [],
  tries: [],
  swaps: [],
  ...extra,
})
const note = (itemId, extra = {}) => ({
  itemId,
  fresh: false,
  part: null,
  suits: null,
  guards: null,
  use: { "vi-VN": `${itemId} làm gì.`, "en-US": `What ${itemId} does.` },
  ...extra,
})
const none = notesByItem([])

test("a change against the version before names what came in and what went out", () => {
  assert.deepEqual(buildChange(["a", "b", "c"], ["a", "c", "d"]), { added: ["b"], dropped: ["d"] })
})

test("an item is told by what it gives, unless it has a place of its own in the build", () => {
  assert.equal(roleOf(pick("a", { damage: 38, toughness: 7 })), "DAMAGE")
  assert.equal(roleOf(pick("a", { damage: 5, toughness: 27 })), "TOUGHNESS")
  assert.equal(roleOf(pick("a", { damage: 21, toughness: 23 })), "BOTH")
  assert.equal(roleOf(pick("a", { damage: 50, toughness: 12 })), "DAMAGE")
  assert.equal(roleOf(pick("a"), note("a", { part: "BOOTS" })), "BOOTS")
})

test("an item an editor put in has no role but its place", () => {
  const notes = notesByItem([note("boots", { part: "BOOTS" })])
  assert.equal(roleIn(made(), "axe", notes), null)
  assert.equal(roleIn(made(), "boots", notes), "BOOTS")
})

test("the plan says how the hero fights and what the build goes for", () => {
  const sword = pick("sword", { damage: 30, toughness: 0 })
  const plates = ["plate", "cloak"].map((id) => pick(id, { damage: 0, toughness: 25 }))
  const kit = { basicShare: 20, ranged: false, healthScales: false }
  const plan = (picks, locale) =>
    planText(
      "Biron",
      picks.map(({ itemId }) => itemId),
      made({ kit, picks }),
      none,
      locale,
    )

  assert.equal(
    plan([sword, ...plates]),
    "Biron đánh gần. Sát thương chủ yếu từ chiêu. Mua món gây đau trước để có sức đánh, rồi thêm 2 món giúp sống lâu khi giao tranh.",
  )
  assert.match(plan([sword]), /dồn hết vào sát thương, nên vào nhanh rồi rút nhanh/)
  assert.match(plan(plates), /dồn hết vào đỡ đòn/)
  assert.match(plan([plates[0], sword]), /Build này gồm 1 món gây đau và 1 món giúp sống lâu\./)
  assert.match(plan([plates[0], sword], "en-US"), /The items: 1 for damage and 1 to stay alive\./)
})

test("a reason that holds for two items is told at the first of them", () => {
  const notes = notesByItem([
    note("bow", { suits: "BASIC_ATTACKS" }),
    note("blade", { suits: "BASIC_ATTACKS" }),
    note("orb", { suits: "COOLDOWN" }),
  ])
  const build = made({ picks: [pick("bow"), pick("blade"), pick("orb")] })
  const texts = suitTexts("Yorn", ["bow", "blade", "orb"], build, notes)
  assert.deepEqual([...texts.keys()], ["bow"])
  assert.match(texts.get("bow"), /^Yorn gây đau chủ yếu bằng đòn thường/)
})

test("an item an editor put in borrows no reason of the machine", () => {
  const notes = notesByItem([note("bow", { suits: "BASIC_ATTACKS" })])
  assert.equal(suitTexts("Yorn", ["bow"], made(), notes).size, 0)
})

test("who buys an item is told in words with the count behind them", () => {
  const habit = (extra) => habitText(pick("bow", extra), 3, "Aya", names)
  assert.equal(habit({}), "Gần như ai cũng mua: có trong 9 trên 10 build của người chơi giỏi.")
  assert.match(habit({ ownCount: 5 }), /^Nhiều người mua: /)
  assert.match(habit({ ownCount: 4 }), /^Một số người mua: [^.]+\.$/)
})

test("an item few buy is told with why it is in the build all the same", () => {
  const like = [
    { heroId: "Yan", count: 8, total: 10 },
    { heroId: "Yue", count: 1, total: 10 },
  ]
  const habit = (extra) => habitText(pick("bow", { ownCount: 2, ...extra }), 3, "Aya", names)
  assert.match(habit({ like }), /Các tướng đánh giống Aya hay mua: Yan\.$/)
  assert.match(habit({ like, rankBefore: 20, rankAfter: 4 }), /Bản này làm nó hợp với Aya hơn trước nên máy đưa vào\.$/)
  assert.match(habit({ ownCount: 0 }), /^Người chơi Aya giỏi chưa mua món này\. Máy chọn vì/)
})

test("an item of the new version is told by where it stands among the best", () => {
  const habit = (rankAfter) => habitText(pick("bow", { fresh: true, rankAfter }), 4, "Aya", names)
  assert.match(habit(2), /^Món mới nên chưa ai kịp mua\. .*một trong ba món hợp nhất với Aya\. Xếp thứ 4 vì /)
  assert.match(habit(6), /một trong 6 món hợp nhất/)
  assert.match(habit(24), /hợp với Aya hơn các món còn lại/)
})

test("what to buy instead stands under the wish it answers", () => {
  const next = (itemId, damage, toughness, share = null) => ({ itemId, damage, toughness, share })
  const choices = (...entries) => choicesFor(pick("bow", { next: entries }), ["bow", "held"])
  assert.deepEqual(
    choices(next("axe", 20, -12), next("cloak", -14, 18), next("held", 30, 0)).map(({ words, items }) => [
      words,
      items,
    ]),
    [
      ["Nếu muốn đánh đau hơn", ["axe"]],
      ["Nếu muốn trâu hơn", ["cloak"]],
    ],
  )
  const only = (entry) => choices(entry).map(({ choice }) => choice)
  assert.deepEqual(only(next("axe", 9, -2)), ["BETTER"])
  assert.deepEqual(only(next("axe", 4, -5)), ["EVEN"])
  assert.deepEqual(only(next("axe", -9, 2)), ["SPARE"])
  assert.deepEqual(only(next("boots", null, null, 31)), ["MANY"])
  assert.deepEqual(only(next("boots", null, null, 2)), [])
})

test("a difference is told in words and a small one not at all", () => {
  assert.equal(effectText(44, -7), "đau hơn nhiều, bù lại kém trâu hơn")
  assert.equal(effectText(-9, 20), "trâu hơn nhiều, bù lại kém đau hơn")
  assert.equal(effectText(10, 1), "đau hơn, độ trâu như cũ")
  assert.equal(effectText(3, -4), "mạnh ngang món cũ")
  assert.equal(effectText(8, 8, "en-US"), "more damage and tougher")
})

test("a swap says what armor does little against such a team", () => {
  const swap = { against: "PHYSICAL_DAMAGE", out: "gaia", in: "axe", damage: 44, toughness: -7 }
  const notes = notesByItem([note("gaia", { guards: "MAGICAL" }), note("axe", { suits: "PENETRATION" })])
  assert.equal(
    swapText(swap, names, notes),
    "Thay GAIA bằng AXE: đau hơn nhiều, bù lại kém trâu hơn. GAIA chỉ đỡ sát thương phép nên ít tác dụng.",
  )
  assert.match(swapText({ ...swap, against: "TANKS" }, names, notes), /Cần xuyên giáp/)
  assert.doesNotMatch(swapText({ ...swap, against: "MAGICAL_DAMAGE" }, names, notes), /ít tác dụng/)
})

test("an item to try is told with what it does", () => {
  const trial = { itemId: "axe", replaces: "bow", rankBefore: null, rankAfter: 3, damage: 9, toughness: 0 }
  assert.equal(
    trialText(trial, names, notesByItem([note("axe")])),
    "axe làm gì. Thay cho BOW thì đau hơn, độ trâu như cũ.",
  )
})

test("what an item does is told in the reader's language, or else in English", () => {
  const axe = note("axe", { use: { "vi-VN": "vi", "en-US": "en", "th-TH": "th" } })
  assert.deepEqual(
    ["vi-VN", undefined, "th-TH", "id-ID"].map((locale) => whatItDoes(axe, locale)),
    ["vi", "vi", "th", "en"],
  )
  assert.equal(whatItDoes(undefined), null)
})

test("advice is left out once it no longer fits the build or gains nothing", () => {
  const trial = { itemId: "axe", replaces: "bow", rankBefore: null, rankAfter: 3, damage: 8, toughness: 0 }
  const swap = { against: "TANKS", out: "bow", in: "axe", damage: 5, toughness: -2 }
  const advice = made({ tries: [trial], swaps: [swap] })

  assert.equal(openTrials(["bow", "cap"], advice).length, 1)
  assert.equal(openTrials(["cap"], advice).length, 0)
  assert.equal(openTrials(["bow"], made({ tries: [{ ...trial, damage: -9, toughness: 2 }] })).length, 0)
  assert.equal(openSwaps(["bow", "axe"], advice).length, 0)
})
