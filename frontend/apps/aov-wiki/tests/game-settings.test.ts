import assert from "node:assert/strict"
import { test } from "node:test"
import { arrangeSection, exhibitLook, picturesOf } from "../src/lib/game-settings/settings-arrange.ts"
import { SETTING_ART } from "../src/lib/game-settings/settings-art.ts"
import { ALL_SETTINGS, GAME_MENU } from "../src/lib/game-settings/settings-catalog.ts"
import { needOfSetting, SETTING_NEEDS } from "../src/lib/game-settings/settings-needs.ts"
import { exhibitSummary } from "../src/lib/game-settings/settings-share.ts"
import {
  menuTabOf,
  settingAddress,
  settingsInside,
  settingsPath,
  SETTINGS_TOPICS,
  topicBySegment,
  topicEntries,
  topicOf,
  topicSegment,
  type SettingsTopicKey,
} from "../src/lib/game-settings/settings-topics.ts"
import { isSetting, type Setting } from "../src/lib/game-settings/settings-types.ts"

const topicNamed = (key: SettingsTopicKey) => SETTINGS_TOPICS.find((topic) => topic.key === key)!
const settingOf = (key: string) => ALL_SETTINGS.find((setting) => setting.key === key)!
const everyPicture = () => true
const noPicture = () => false
const keys = (settings: readonly { key: string }[]) => settings.map((setting) => setting.key)

test("every setting and panel has its own key", () => {
  const all = GAME_MENU.flatMap((tab) => tab.entries.map((entry) => entry.key))
  assert.equal(new Set(all).size, all.length)
})

test("every picture the page names is a picture in Media, and Media holds none the page no longer names", () => {
  const named = new Set(
    GAME_MENU.flatMap((tab) =>
      tab.entries.flatMap((entry) => (isSetting(entry) ? picturesOf(entry) : (entry.pictures ?? []))),
    ).map((picture) => picture.art),
  )
  assert.deepEqual(
    [...named].filter((art) => !SETTING_ART[art]),
    [],
  )
  assert.deepEqual(
    Object.keys(SETTING_ART).filter((art) => !named.has(art)),
    [],
  )
  for (const [art, address] of Object.entries(SETTING_ART))
    assert.match(address, /^https:\/\/img\.athahub\.com\/assets\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/, art)
})

test("a setting that belongs to another names one on the same tab", () => {
  for (const tab of GAME_MENU)
    for (const entry of tab.entries.filter(isSetting))
      if (entry.under)
        assert.ok(
          tab.entries.some((other) => other.key === entry.under),
          `${entry.key} belongs to ${entry.under}`,
        )
})

test("a setting to compare has pairs to compare: two option pictures, two of its own, or both", () => {
  for (const setting of ALL_SETTINGS.filter((each) => each.compare)) {
    const options = "options" in setting ? setting.options.filter((option) => option.picture).length : 0
    const own = setting.pictures?.length ?? 0
    assert.ok([0, 2].includes(options) && [0, 2].includes(own) && options + own > 0, setting.key)
  }
})

test("every card behind the game's question marks has been read", () => {
  assert.deepEqual(keys(ALL_SETTINGS.filter((setting) => setting.hintUnread)), [])
})

test("the topics show every setting and panel of the game's menu once, listed or inside the one it belongs to", () => {
  const listed = SETTINGS_TOPICS.flatMap((topic) => keys(topicEntries(topic)))
  const inside = listed.flatMap((key) => keys(settingsInside(key)))
  const every = GAME_MENU.flatMap((tab) => keys(tab.entries))
  assert.deepEqual([...listed, ...inside].sort(), [...every].sort())
})

test("a privacy switch is on the page only with what it does in plain words", () => {
  const privacy = GAME_MENU.find((tab) => tab.key === "privacy")!
  for (const entry of privacy.entries.filter(isSetting)) if (!entry.under) assert.ok(entry.explain, entry.key)
})

test("a setting drawn inside another goes with it, unless its topic lists it", () => {
  assert.deepEqual(keys(settingsInside("camera")), ["camera-speed"])
  assert.deepEqual(keys(settingsInside("graphics-mode")), ["detail-quality", "frame-rate", "hd-resolution"])
  assert.deepEqual(keys(settingsInside("cast-mode")), [])
  assert.equal(topicOf("camera-speed").key, "controls")
})

test("settings that work together share a topic, wherever the game keeps them", () => {
  for (const key of ["target-marker", "target-select", "skill-portraits", "target-stats"])
    assert.equal(topicOf(key).key, "controls", key)
  assert.equal(menuTabOf("target-select").key, "controls")
  assert.equal(menuTabOf("skill-portraits").key, "interface")
  for (const key of ["camera", "camera-angle", "camera-frame"]) assert.equal(topicOf(key).key, "controls", key)
  assert.deepEqual(
    [menuTabOf("camera").key, menuTabOf("camera-angle").key, menuTabOf("camera-frame").key],
    ["controls", "display", "interface"],
  )
})

test("a setting with a picture to show gets a picture row, else a row of words when it has words", () => {
  assert.equal(exhibitLook(settingOf("attack-mode"), everyPicture), "stage")
  assert.equal(exhibitLook(settingOf("attack-mode"), noPicture), "idea")
  assert.equal(exhibitLook(settingOf("target-select"), noPicture), "idea")
  assert.equal(exhibitLook(settingOf("minimap-ping"), everyPicture), "index")
  assert.deepEqual(
    picturesOf(settingOf("graphics-mode")).map((picture) => picture.art),
    ["graphics-smooth", "graphics-quality", "graphics-smooth-scene", "graphics-quality-scene"],
  )
})

test("a run of plain settings in a section reads as one block of short lines", () => {
  const casting = topicNamed("controls").sections[1].entries
  const parts = (shown: () => boolean) =>
    arrangeSection(casting, shown, settingsInside).map((part) =>
      part.kind === "lines" ? keys(part.settings) : part.kind,
    )
  assert.deepEqual(parts(everyPicture), [["cast-mode"], "row", "row", "row", "row", "row"])
  assert.deepEqual(parts(noPicture), [["cast-mode", "aim-anchor"], "row", "row", "row", "row"])
  const pings = arrangeSection(topicNamed("controls").sections[4].entries, everyPicture, settingsInside)
  assert.deepEqual(
    pings.map((part) => part.kind),
    ["lines", "row", "row", "panel"],
  )
})

test("a plain setting holding settings with words of their own gets a row", () => {
  const parent: Setting = { kind: "toggle", key: "parent", name: ["Cha", "Parent"] }
  const child: Setting = {
    kind: "toggle",
    key: "child",
    name: ["Con", "Child"],
    under: "parent",
    explain: ["Lời", "Words"],
  }
  const insideOf = (key: string) => (key === "parent" ? [child] : [])
  assert.deepEqual(arrangeSection([parent], noPicture, insideOf), [{ kind: "row", setting: parent }])
  assert.deepEqual(
    arrangeSection([parent], noPicture, () => []),
    [{ kind: "lines", settings: [parent] }],
  )
})

test("a piece's link preview says what it does in the Wiki's words", () => {
  assert.equal(
    exhibitSummary(settingOf("attack-mode"), "en-US"),
    "Minions and Towers adds two small buttons by the attack button: one hits only minions, one only towers. Pick the target adds a minion button and a hero button.",
  )
})

test("a piece without words of the Wiki previews the game's first line, else its options", () => {
  assert.ok(exhibitSummary(settingOf("chase-while-moving"), "vi-VN").startsWith("Khi chọn mở"))
  assert.equal(exhibitSummary(settingOf("minimap-ping"), "vi-VN"), "Ấn gửi; Ấn lâu gửi")
  assert.equal(exhibitSummary(settingOf("wifi-and-4g"), "en-US"), "On or off.")
})

test("a topic's path segment leads back to it, and a setting's address to its row", () => {
  assert.equal(topicSegment("pictureNetwork"), "picture-network")
  assert.equal(settingsPath("pictureNetwork"), "/settings/picture-network")
  for (const topic of SETTINGS_TOPICS) assert.equal(topicBySegment(topicSegment(topic.key)), topic)
  assert.equal(topicBySegment("aim"), undefined)
  assert.equal(settingAddress("camera-speed"), "/settings/controls#camera-speed")
})

test("every setting sorted by need is in the catalog, under one need only", () => {
  const keys = SETTING_NEEDS.flatMap((need) => need.advice.map((advice) => advice.setting))
  assert.equal(new Set(keys).size, keys.length)
  for (const key of keys) assert.ok(settingOf(key), key)
})

test("a suggestion names a choice the setting has", () => {
  for (const need of SETTING_NEEDS)
    for (const advice of need.advice) {
      const setting = settingOf(advice.setting)
      for (const pick of [advice.pick, ...(advice.cases ?? []).map((each) => each.pick)]) {
        if (!pick) continue
        if ("options" in pick) {
          assert.ok("options" in setting, advice.setting)
          for (const place of pick.options) assert.ok(place < setting.options.length, advice.setting)
        }
        if ("end" in pick) assert.equal(setting.kind, "level", advice.setting)
        if ("on" in pick) assert.equal(setting.kind, "toggle", advice.setting)
      }
    }
})

test("a setting for some heroes says whom it suits", () => {
  const heroes = SETTING_NEEDS.find((need) => need.key === "heroes")!
  for (const advice of heroes.advice) assert.ok(advice.fit, advice.setting)
  assert.equal(needOfSetting("collision-hint")?.key, "heroes")
  assert.equal(needOfSetting("vibration"), undefined)
})
