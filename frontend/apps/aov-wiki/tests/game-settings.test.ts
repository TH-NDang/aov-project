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
import { exhibitText } from "../src/lib/game-settings/settings-share.ts"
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

test("a setting to compare has two option pictures and two of its own", () => {
  for (const setting of ALL_SETTINGS.filter((each) => each.compare)) {
    const options = "options" in setting ? setting.options.filter((option) => option.picture) : []
    assert.equal(options.length, 2, setting.key)
    assert.equal(setting.pictures?.length, 2, setting.key)
  }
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
  assert.equal(exhibitLook(settingOf("joystick"), everyPicture), "index")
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
    "target-select",
    "collision-hint",
  ])
  assert.deepEqual(keys(exhibits.ideas), ["aim-sensitivity", "flicker-direction", "auto-target", "chase-while-moving"])
  assert.deepEqual(keys(exhibits.inside.get("camera") ?? []), ["camera-speed"])
  assert.deepEqual(keys(exhibits.index[0]?.settings ?? []).slice(0, 2), ["camera", "target-marker"])
})

test("the plain list keeps the game's headings in order", () => {
  const headings = arrangeTab(tabOf("privacy"), everyPicture).index.map((group) => group.heading?.[1])
  assert.deepEqual(headings, ["Teams", "Profile", "Interaction", "Other", "Friend suggestions", "Suggest me to others"])
})

test("a piece copies as its name, place, options, what it does and its address", () => {
  const address = "https://athahub.com/en/settings/controls#attack-mode"
  assert.equal(
    exhibitText(settingOf("attack-mode"), tabOf("controls"), true, address),
    [
      "Attack buttons",
      "Arena of Valor settings, Controls tab",
      "- Auto attack (default)",
      "- Minions + towers",
      "- Pick the target",
      "Minions + towers adds two small buttons by the attack button: one hits only minions, one only towers. Pick the target adds a minion button and a hero button.",
      address,
    ].join("\n"),
  )
})

test("a piece without words of the Wiki copies the game's words and its tip", () => {
  const lines = exhibitText(settingOf("chase-while-moving"), tabOf("controls"), false).split("\n")
  assert.deepEqual(lines.slice(0, 4), [
    "Ưu tiên công kích địch khi di chuyển",
    "Cài đặt Liên Quân, mục Điều khiển",
    "- Mở (mặc định)",
    "- Đóng",
  ])
  assert.ok(lines[4]?.startsWith("Khi chọn mở"))
  assert.ok(lines.at(-1)?.startsWith("Mẹo: "))
})

test("a tab's path segment leads back to it", () => {
  assert.equal(tabSegment("quickChat"), "quick-chat")
  assert.equal(settingsPath("networkCheck"), "/settings/network-check")
  for (const tab of SETTINGS_TABS) assert.equal(tabBySegment(tabSegment(tab.key)), tab)
  assert.equal(tabBySegment("nothing"), undefined)
})
