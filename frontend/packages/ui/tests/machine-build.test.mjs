import assert from "node:assert/strict"
import { test } from "node:test"
import {
  buildChange,
  changeText,
  habitText,
  openSwaps,
  openTrials,
  runnerText,
  sourceText,
  swapText,
} from "../src/lib/machine-build.ts"

const names = { item: (id) => id.toUpperCase(), hero: (id) => id }
const pick = (extra = {}) => ({
  itemId: "bow",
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
const made = (extra = {}) => ({ ownBuilds: 10, like: [], previous: [], picks: [], tries: [], swaps: [], ...extra })

test("a change against the version before names what came in and what went out", () => {
  assert.deepEqual(buildChange(["a", "b", "c"], ["a", "c", "d"]), { added: ["b"], dropped: ["d"] })
  assert.equal(changeText(["a", "b"], made({ previous: ["a", "c"] }), names), "So với bản trước: thêm B, bỏ C.")
  assert.equal(changeText(["b", "a"], made({ previous: ["a", "b"] }), names), "Giữ các món của bản trước.")
})

test("a hero without earlier builds is told with the heroes it was worked out from", () => {
  const text = changeText(["a"], made({ like: ["Aya", "Yan"] }), names, "en-US")
  assert.equal(text, "A new hero without earlier builds, worked out from heroes with a similar kit: Aya, Yan.")
})

test("heroes with a like kit are named only for an item the hero's own players rarely take", () => {
  const like = [
    { heroId: "Aya", count: 8, total: 10 },
    { heroId: "Yan", count: 0, total: 10 },
  ]
  assert.equal(habitText(pick({ like }), names), "9/10 build của tướng này có món này.")
  assert.equal(
    habitText(pick({ ownCount: 2, like }), names),
    "2/10 build của tướng này có món này. Tướng có bộ chiêu giống: Aya 8/10.",
  )
})

test("an item of the new version is told by where it stands in the numbers", () => {
  assert.equal(
    habitText(pick({ fresh: true, rankAfter: 2 }), names),
    "Món mới, chưa ai lên. Theo con số, nó đứng thứ 2 với tướng này.",
  )
})

test("stats are named as on the item, in the reader's language", () => {
  const sources = ["physical-attack", "passive"]
  assert.equal(sourceText(pick({ sources }), "vi-VN"), "Lợi nhiều nhất từ công vật lý và nội tại.")
  assert.equal(sourceText(pick({ sources }), "en-US"), "Most of the gain comes from Attack Damage and its passive.")
})

test("the item next in line is told with what it would change, or with its share of the picks", () => {
  const next = (entry) => [{ itemId: "axe", damage: null, toughness: null, share: null, ...entry }]
  assert.equal(
    runnerText(pick({ next: next({ damage: -4, toughness: 0 }) }), names),
    "Đứng thứ hai: AXE. Thay vào thì sát thương −4%, độ trâu như nhau.",
  )
  assert.equal(runnerText(pick({ next: next({ share: 31 }) }), names), "Đứng thứ hai: AXE, 31% lượt chọn.")
  assert.equal(runnerText(pick({ next: next({ share: 2 }) }), names), null)
})

test("the reader is told when players' habit outweighs better numbers", () => {
  const next = [{ itemId: "axe", damage: 9, toughness: 0, share: null }]
  assert.match(runnerText(pick({ next }), names), /thói quen của người chơi giữ lại món này/)
})

test("a swap says which item takes the place of which", () => {
  const swap = { against: "TANKS", out: "bow", in: "axe", damage: 5, toughness: -2 }
  assert.equal(swapText(swap, names), "Thay BOW bằng AXE: sát thương +5%, độ trâu −2%.")
})

test("advice is left out once the item it replaces is gone or its own item is in the build", () => {
  const trial = { itemId: "axe", replaces: "bow", rankBefore: null, rankAfter: 3, damage: 4, toughness: 0 }
  const swap = { against: "TANKS", out: "bow", in: "axe", damage: 5, toughness: -2 }
  const advice = made({ tries: [trial], swaps: [swap] })

  assert.equal(openTrials(["bow", "cap"], advice).length, 1)
  assert.equal(openTrials(["cap"], advice).length, 0)
  assert.equal(openSwaps(["bow", "axe"], advice).length, 0)
})
