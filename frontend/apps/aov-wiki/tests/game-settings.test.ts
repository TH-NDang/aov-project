import assert from "node:assert/strict"
import { test } from "node:test"
import {
  SETTINGS_BY_NUMBER,
  SETTINGS_TABS,
  settingsPath,
  tabBySegment,
  tabSegment,
} from "../src/lib/game-settings/settings-catalog.ts"
import {
  decodeSetup,
  encodeSetup,
  readPastedSetup,
  setupRows,
  setupText,
  tabCounts,
  valueWords,
  withPick,
  withSetupParam,
} from "../src/lib/game-settings/settings-setup.ts"
import { isSetting, valueCount, type Words } from "../src/lib/game-settings/settings-types.ts"

const english = (words: Words) => words[1]
const settings = SETTINGS_TABS.flatMap((tab) => tab.entries.filter(isSetting))

test("every setting has its own number and key", () => {
  assert.equal(new Set(settings.map((setting) => setting.n)).size, settings.length)
  const keys = SETTINGS_TABS.flatMap((tab) => tab.entries.map((entry) => entry.key))
  assert.equal(new Set(keys).size, keys.length)
})

test("every setting fits in a version 1 code", () => {
  for (const setting of settings) {
    assert.ok(setting.n > 0 && setting.n < 36 * 36, `number of ${setting.key}`)
    assert.ok(valueCount(setting) <= 36, `values of ${setting.key}`)
  }
})

test("a setting that belongs to another names one on the same tab", () => {
  for (const tab of SETTINGS_TABS)
    for (const entry of tab.entries.filter(isSetting))
      if (entry.under)
        assert.ok(
          tab.entries.some((other) => other.key === entry.under),
          `${entry.key} belongs to ${entry.under}`,
        )
})

test("a setup survives its code", () => {
  const setup = new Map([
    [1, 2],
    [7, 10],
    [96, 1],
  ])
  const code = encodeSetup(setup)
  assert.equal(code, "101207a2o1")
  assert.deepEqual(decodeSetup(code), setup)
})

test("a code lists settings by number whatever order they were picked in", () => {
  assert.equal(
    encodeSetup(
      new Map([
        [96, 1],
        [1, 0],
      ]),
    ),
    encodeSetup(
      new Map([
        [1, 0],
        [96, 1],
      ]),
    ),
  )
})

test("a code drops settings the Wiki does not know and values out of range", () => {
  // 999 is no setting; setting 1 has three options, so value 9 is out of range.
  assert.deepEqual(decodeSetup("1rr1019020"), new Map([[2, 0]]))
})

test("text that is not a code reads as none", () => {
  assert.equal(decodeSetup("2010"), null)
  assert.equal(decodeSetup("10"), null)
  assert.equal(decodeSetup("hello"), null)
})

test("a pasted link, copied text or bare code gives the setup", () => {
  const setup = new Map([[4, 2]])
  const code = encodeSetup(setup)
  assert.deepEqual(readPastedSetup(code), setup)
  assert.deepEqual(readPastedSetup(`https://athahub.com/vi/cai-dat?setup=${code}`), setup)
  assert.deepEqual(readPastedSetup(setupText(setup, english, `https://athahub.com/en/settings?setup=${code}`)), setup)
  assert.equal(readPastedSetup("no setup in here"), null)
})

test("picking the value again through null clears it", () => {
  const picked = withPick(new Map(), 6, 1)
  assert.deepEqual(picked, new Map([[6, 1]]))
  assert.deepEqual(withPick(picked, 6, null), new Map())
})

test("a value reads as its option, Off/On or a step out of ten", () => {
  assert.deepEqual(valueWords(SETTINGS_BY_NUMBER.get(4)!, 2), ["Cao", "High"])
  assert.equal(english(valueWords(SETTINGS_BY_NUMBER.get(22)!, 1)), "On")
  assert.equal(english(valueWords(SETTINGS_BY_NUMBER.get(7)!, 6)), "6/10")
})

test("the copied text lists the settings tab by tab and ends with the link", () => {
  const text = setupText(
    new Map([
      [49, 1],
      [4, 2],
    ]),
    english,
    "https://athahub.com/en/settings?setup=1",
  )
  assert.equal(
    text,
    [
      "Arena of Valor settings",
      "Graphics\n- Frame rate (FPS): High",
      "Display\n- Camera angle: Far",
      "See and use this setup: https://athahub.com/en/settings?setup=1",
    ].join("\n\n"),
  )
})

test("the rows and counts of a setup follow the game's tabs", () => {
  const setup = new Map([
    [24, 0],
    [1, 0],
    [2, 1],
  ])
  assert.deepEqual(
    setupRows(setup).map(({ tab, rows }) => [tab.key, rows.map(({ setting }) => setting.n)]),
    [
      ["graphics", [1, 2]],
      ["interface", [24]],
    ],
  )
  assert.deepEqual(tabCounts(setup, "graphics"), { picked: 2, total: 5 })
})

test("a tab's path segment leads back to it", () => {
  assert.equal(tabSegment("quickChat"), "quick-chat")
  assert.equal(settingsPath("networkCheck"), "/settings/network-check")
  for (const tab of SETTINGS_TABS) assert.equal(tabBySegment(tabSegment(tab.key)), tab)
  assert.equal(tabBySegment("nothing"), undefined)
})

test("a setup code goes before the hash of a path", () => {
  assert.equal(withSetupParam("/settings/controls#camera", "1012"), "/settings/controls?setup=1012#camera")
  assert.equal(withSetupParam("/settings?x=1", "1012"), "/settings?x=1&setup=1012")
})
