import assert from "node:assert/strict"
import { test } from "node:test"
import { arrangeTab, exhibitLook, picturesOf } from "../src/lib/game-settings/settings-arrange.ts"
import {
  ALL_SETTINGS,
  SETTINGS_TABS,
  settingsPath,
  tabBySegment,
  tabSegment,
} from "../src/lib/game-settings/settings-catalog.ts"
import { needOfSetting, SETTING_NEEDS } from "../src/lib/game-settings/settings-needs.ts"
import { exhibitSummary } from "../src/lib/game-settings/settings-share.ts"
import { isSetting, type Setting, type SettingsTabKey } from "../src/lib/game-settings/settings-types.ts"

const tabOf = (key: SettingsTabKey) => SETTINGS_TABS.find((tab) => tab.key === key)!
const settingOf = (key: string) => ALL_SETTINGS.find((setting) => setting.key === key)!
const everyPicture = () => true
const noPicture = () => false
const keys = (settings: readonly Setting[]) => settings.map((setting) => setting.key)

test("every setting and panel has its own key", () => {
  const all = SETTINGS_TABS.flatMap((tab) => tab.entries.map((entry) => entry.key))
  assert.equal(new Set(all).size, all.length)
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

test("a tab shows each of its settings once, the ones that belong to another inside it", () => {
  for (const tab of SETTINGS_TABS)
    for (const shown of [everyPicture, noPicture]) {
      const exhibits = arrangeTab(tab, shown)
      const top = [...exhibits.stages, ...exhibits.ideas, ...exhibits.index.flatMap((group) => group.settings)]
      const inside = [...exhibits.inside.values()].flat()
      assert.deepEqual([...keys(top), ...keys(inside)].sort(), keys(tab.entries.filter(isSetting)).sort(), tab.key)
      assert.ok(
        inside.every((setting) => setting.under && keys(top).includes(setting.under)),
        tab.key,
      )
    }
})

test("a setting with a picture to show is a stage piece, else a card when it has words", () => {
  assert.equal(exhibitLook(settingOf("attack-mode"), everyPicture), "stage")
  assert.equal(exhibitLook(settingOf("attack-mode"), noPicture), "idea")
  assert.equal(exhibitLook(settingOf("target-select"), noPicture), "idea")
  assert.equal(exhibitLook(settingOf("minimap-ping"), everyPicture), "index")
  assert.deepEqual(
    picturesOf(settingOf("graphics-mode")).map((picture) => picture.art),
    ["graphics-smooth", "graphics-quality", "graphics-smooth-scene", "graphics-quality-scene"],
  )
})

test("the controls tab puts pieces with pictures first, then cards, then the plain list", () => {
  const exhibits = arrangeTab(tabOf("controls"), everyPicture)
  assert.deepEqual(keys(exhibits.stages), [
    "precise-attack",
    "attack-mode",
    "cancel-skill",
    "target-marker",
    "target-select",
    "aim-anchor",
    "joystick",
    "camera-follow-aim",
    "collision-hint",
  ])
  assert.deepEqual(keys(exhibits.ideas), [
    "aim-sensitivity",
    "camera",
    "flicker-direction",
    "auto-target",
    "chase-while-moving",
    "auto-decline-surrender",
  ])
  assert.deepEqual(keys(exhibits.inside.get("camera") ?? []), ["camera-speed"])
  assert.deepEqual(keys(exhibits.inside.get("cast-mode") ?? []), [])
  assert.deepEqual(keys(exhibits.index[0]?.settings ?? []), ["cast-mode", "minimap-ping"])
})

test("a setting that belongs to another but has pictures of its own is a piece of its own", () => {
  const exhibits = arrangeTab(tabOf("graphics"), everyPicture)
  assert.deepEqual(keys(exhibits.stages), ["graphics-mode", "picture-quality"])
  assert.deepEqual(keys(exhibits.inside.get("graphics-mode") ?? []), ["detail-quality", "frame-rate", "hd-resolution"])
  assert.deepEqual(keys(arrangeTab(tabOf("graphics"), noPicture).inside.get("graphics-mode") ?? []), [
    "picture-quality",
    "detail-quality",
    "frame-rate",
    "hd-resolution",
  ])
})

test("the plain list keeps the game's headings in order", () => {
  const headings = arrangeTab(tabOf("privacy"), everyPicture).index.map((group) => group.heading?.[1])
  assert.deepEqual(headings, ["Teams", "Profile", "Interaction", "Other", "Friend suggestions", "Suggest me to others"])
})

test("a piece's link preview says what it does in the Wiki's words", () => {
  assert.equal(
    exhibitSummary(settingOf("attack-mode"), true),
    "Minions and Towers adds two small buttons by the attack button: one hits only minions, one only towers. Pick the target adds a minion button and a hero button.",
  )
})

test("a piece without words of the Wiki previews the game's first line, else its options", () => {
  assert.ok(exhibitSummary(settingOf("chase-while-moving"), false).startsWith("Khi chọn mở"))
  assert.equal(exhibitSummary(settingOf("minimap-ping"), false), "Ấn gửi; Ấn lâu gửi")
  assert.equal(exhibitSummary(settingOf("visitors"), true), "On or off.")
})

test("a tab's path segment leads back to it", () => {
  assert.equal(tabSegment("quickChat"), "quick-chat")
  assert.equal(settingsPath("networkCheck"), "/settings/network-check")
  for (const tab of SETTINGS_TABS) assert.equal(tabBySegment(tabSegment(tab.key)), tab)
  assert.equal(tabBySegment("nothing"), undefined)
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
