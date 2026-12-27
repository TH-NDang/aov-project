import assert from "node:assert/strict"
import { test } from "node:test"
import { mainStatReading, mainStats } from "../src/features/warehouse/build/build-loadout.ts"
import type { LoadoutStat } from "../src/features/warehouse/build/loadout-stats.ts"
import { buildHref, readBuildQuery } from "../src/lib/build-address.ts"
import {
  BUILD_NAME_LENGTH,
  BUILD_NOTE_LENGTH,
  keptNames,
  namedParts,
  oneLine,
  readBuildLook,
  versionDay,
  WHOLE_LOOK,
  writeBuildLook,
} from "../src/lib/build-look.ts"

const read = (search: string) => readBuildLook(new URLSearchParams(search))

test("only a link made to share a build says how it is shown", () => {
  assert.equal(read("items=giay"), null)
  assert.equal(read("items=giay&skin=a&name=b"), null)
  assert.deepEqual(read("show=stats,la,set"), { ...WHOLE_LOOK, parts: ["set", "stats"] })
  // A picture of the items alone still says so, or the link would open the editor.
  assert.deepEqual(writeBuildLook({ ...WHOLE_LOOK, parts: [] }), [["show", "items"]])
  assert.deepEqual(read("show=items"), { ...WHOLE_LOOK, parts: [] })
})

test("a look comes back from the address it was written to, after the build", () => {
  const look = {
    ...{ skin: "violet-meo-1", name: "Chí mạng & tốc đánh", note: "Giữ Tốc biến", day: "2026-12-10" },
    ...{ parts: ["slots", "set"] as const, names: ["set", "items"] as const },
  }
  const href = buildHref("violet", readBuildQuery(new URLSearchParams("items=giay")), look)
  assert.match(
    href,
    /\/violet\?items=giay&show=set%2Cslots&names=items%2Cset&skin=violet-meo-1&name=Ch.*&note=Gi.*&day=2026-12-10$/,
  )
  assert.deepEqual(read(href.slice(href.indexOf("?"))), {
    ...{ ...look, parts: ["set", "slots"], names: ["items", "set"] },
  })
})

test("each shape of the picture names its usual parts until its maker chooses", () => {
  assert.deepEqual(namedParts(WHOLE_LOOK, false), [])
  assert.deepEqual(namedParts(WHOLE_LOOK, true), ["items", "stats"])
  assert.deepEqual(namedParts({ names: ["set"] }, true), ["set"])
  // A choice that is back at the usual one leaves the address as it was.
  assert.equal(keptNames([], false), null)
  assert.equal(keptNames(["stats", "items"], true), null)
  assert.deepEqual(keptNames(["items"], true), ["items"])
  // No names at all is a choice too, on the shape that usually has some.
  assert.deepEqual(keptNames([], true), [])
  assert.deepEqual(writeBuildLook({ ...WHOLE_LOOK, parts: ["set"], names: [] }), [
    ...([
      ["show", "set"],
      ["names", "none"],
    ] as const),
  ])
  assert.deepEqual(read("show=set&names=none")!.names, [])
  assert.deepEqual(read("show=set&names=set,la")!.names, ["set"])
})

test("a build says the day of its version, with the year once that is over", () => {
  assert.equal(read("show=set&day=10/12")!.day, null)
  assert.equal(read("show=set&day=2026-13-40")!.day, null)
  assert.equal(versionDay("2026-12-10", new Date("2026-12-26T12:00:00Z")), "10/12")
  assert.equal(versionDay("2026-12-10", new Date("2027-02-01T12:00:00Z")), "10/12/2026")
})

test("a build's name and note are each one short line without letters nobody sees", () => {
  const buildName = (words: string) => oneLine(words, BUILD_NAME_LENGTH)

  assert.equal(buildName("  Chí\n mạng\u202e \u200b cuối\u0000trận "), "Chí mạng cuối trận")
  assert.equal(buildName("Chí".normalize("NFD")), "Chí".normalize("NFC"))
  assert.equal(buildName(" \u200b "), null)
  assert.equal([...buildName("🔥".repeat(60))!].length, BUILD_NAME_LENGTH)
  assert.equal([...read(`show=set&note=${"a".repeat(200)}`)!.note!].length, BUILD_NOTE_LENGTH)
})

const stat = (key: string, value: number, from: "hero" | "item" = "item", percent: number | null = null) =>
  ({ key, value, percent, inPercent: false, sources: [{ from }] }) as unknown as LoadoutStat

test("a picture tells health, the attack the build relies on, then what the build adds to", () => {
  const keys = (stats: LoadoutStat[], most = 5) => mainStats(stats, most).map(({ key }) => key)
  const hero = [stat("HP", 6000, "hero"), stat("ARMOR", 400, "hero"), stat("MAGIC_DEFENSE", 200, "hero")]
  const crit = [stat("CRITICAL_CHANCE", 40), stat("ARMOR_PIERCE", 100), stat("MAGIC_PIERCE", 60)]
  assert.deepEqual(keys([...hero, stat("ATTACK_DAMAGE", 800), stat("ABILITY_POWER", 0, "hero"), ...crit]), [
    ...["HP", "ATTACK_DAMAGE", "CRITICAL_CHANCE", "ARMOR_PIERCE", "ARMOR"],
  ])
  // A mage's build tells the magic side of both.
  assert.deepEqual(keys([...hero, stat("ATTACK_DAMAGE", 200, "hero"), stat("ABILITY_POWER", 900), ...crit], 4), [
    ...["HP", "ABILITY_POWER", "CRITICAL_CHANCE", "MAGIC_PIERCE"],
  ])
  assert.deepEqual(keys([]), [])
})

test("a pierce the build gives only as a share of armor is told as that share", () => {
  assert.equal(mainStatReading(stat("ARMOR_PIERCE", 124, "item", 35)), "124")
  assert.equal(mainStatReading(stat("ARMOR_PIERCE", 0, "item", 35)), "35%")
  assert.equal(mainStatReading(stat("ARMOR", 0)), "0")
})
