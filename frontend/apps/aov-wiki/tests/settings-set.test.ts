import assert from "node:assert/strict"
import { test } from "node:test"
import { ALL_SETTINGS } from "../src/lib/game-settings/settings-catalog.ts"
import { RETIRED_NUMBERS, SETTING_NUMBERS } from "../src/lib/game-settings/settings-numbers.ts"
import {
  decodeSet,
  encodeSet,
  missingInMarket,
  readPastedSet,
  setPath,
  setSections,
  setText,
  valueCount,
  valueWords,
  withPick,
  type SettingsSet,
} from "../src/lib/game-settings/settings-set.ts"

const english = (words: readonly [string, string]) => words[1]

const sample: SettingsSet = {
  market: "VN",
  picks: new Map([
    ["camera", 2],
    ["graphics-mode", 1],
    ["aim-sensitivity", 7],
    ["fps-counter", 1],
  ]),
}

test("every setting on the page has a number of its own, and no number of a retired setting is given again", () => {
  const numbers = ALL_SETTINGS.map((setting) => SETTING_NUMBERS[setting.key])
  assert.ok(numbers.every((n) => Number.isInteger(n) && n! > 0 && n! < 36 ** 2))
  assert.equal(new Set(numbers).size, numbers.length)
  assert.ok(numbers.every((n) => !RETIRED_NUMBERS.includes(n!)))
  assert.deepEqual(Object.keys(SETTING_NUMBERS).sort(), ALL_SETTINGS.map((setting) => setting.key).sort())
})

test("a set read back from its code is the set that was written", () => {
  const read = decodeSet(encodeSet(sample))
  assert.equal(read?.set.market, "VN")
  assert.deepEqual([...read!.set.picks].sort(), [...sample.picks].sort())
  assert.equal(read?.unknown, 0)
})

test("a code starts with its market and the format's version, its settings in number order", () => {
  assert.match(encodeSet(sample), /^vn1-(?:[0-9a-z]{3})+$/)
  assert.equal(encodeSet({ market: "TH", picks: new Map([["graphics-mode", 2]]) }), "th1-012")
})

test("a set from another market keeps its market", () => {
  assert.equal(decodeSet("tw1-012")?.set.market, "TW")
})

test("a code counts the settings this Wiki does not know instead of showing them", () => {
  const read = decodeSet(`vn1-zz0${encodeSet(sample).slice(4)}`)
  assert.equal(read?.unknown, 1)
  assert.deepEqual([...read!.set.picks].sort(), [...sample.picks].sort())
})

test("a value a setting cannot take is not read", () => {
  const read = decodeSet("vn1-01z")
  assert.equal(read?.set.picks.size, 0)
  assert.equal(read?.unknown, 1)
})

test("text that is not a code is not read as one", () => {
  for (const text of ["", "vn1", "vn2-012", "1012", "vn1-01", "hello world"]) assert.equal(decodeSet(text), null, text)
})

test("a pasted link, the copied text or the bare code all open the set", () => {
  const code = encodeSet(sample)
  const link = `https://athahub.com/vi/cai-dat/bo-cai-dat?region=VN&set=${code}`
  const copied = setText(sample, english, "Arena of Valor setup", link)
  for (const pasted of [code, ` ${code.toUpperCase()} `, link, copied])
    assert.equal(readPastedSet(pasted)?.code, code, pasted.slice(0, 40))
  assert.equal(readPastedSet("two words"), null)
})

test("the path of a set carries its code", () => {
  assert.equal(setPath("vn1-012"), "/settings/set?set=vn1-012")
})

test("picking again changes a value and letting go takes the setting out", () => {
  const changed = withPick(sample, "camera", 0)
  assert.equal(changed.picks.get("camera"), 0)
  assert.equal(withPick(changed, "camera", null).picks.has("camera"), false)
  assert.equal(sample.picks.get("camera"), 2)
})

test("a value is said as the game's option, Off or On, or a step out of ten", () => {
  const byKey = new Map(ALL_SETTINGS.map((setting) => [setting.key, setting]))
  assert.equal(english(valueWords(byKey.get("fps-counter")!, 1)), "On")
  assert.equal(english(valueWords(byKey.get("aim-sensitivity")!, 7)), "Level 7/10")
  const camera = byKey.get("camera")!
  assert.ok(camera.kind === "choice" || camera.kind === "scale")
  assert.equal(valueWords(camera, 2), camera.options[2]!.label)
  assert.equal(valueCount(byKey.get("aim-sensitivity")!), 11)
})

test("the sections list every setting of the page once, and a set's only what it picks", () => {
  const listed = setSections().flatMap((section) => section.settings.map((setting) => setting.key))
  assert.deepEqual([...listed].sort(), ALL_SETTINGS.map((setting) => setting.key).sort())
  const picked = setSections(sample).flatMap((section) => section.settings.map((setting) => setting.key))
  assert.deepEqual([...picked].sort(), [...sample.picks.keys()].sort())
})

test("the text for a chat lists the picks topic by topic and ends with the link", () => {
  const lines = setText(sample, english, "Arena of Valor setup", "https://example.test/x").split("\n")
  assert.equal(lines[0], "Arena of Valor setup")
  assert.ok(lines.includes("Controls"))
  assert.ok(lines.some((line) => line.startsWith("- ") && line.endsWith(": Level 7/10")))
  assert.equal(lines.at(-1), "Open this set: https://example.test/x")
})

test("only a market whose game was checked can lack a setting", () => {
  assert.equal(missingInMarket("VN", "camera"), false)
  assert.equal(missingInMarket("TH", "camera"), false)
})
