import assert from "node:assert/strict"
import { test } from "node:test"
import { wikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import {
  knownSubjects,
  patchCard,
  readSharedPatch,
  sharedEntry,
  sharedLines,
  sharedPatchMeta,
} from "../src/features/updates/shared-patch.ts"
import { patchPath, placeId, placeSearch, readPlace, readPlaceHash } from "../src/lib/patch-address.ts"
import { toldChanges } from "../src/features/updates/told-changes.ts"
import { alsoCalled, entryNamer, findPatch, findPlace, nearestPatch } from "../src/lib/patch-places.ts"

const lookup = wikiSlugLookup([
  {
    kind: "hero",
    id: "hero-1",
    code: "kaine",
    aliases: ["batman"],
    slugs: { "vi-VN": "kaine", "en-US": "kaine" },
    retired: { "vi-VN": ["nguoi-doi"] },
  },
])
const called = alsoCalled(lookup, "vi-VN")

const patch = {
  id: "patch-1",
  code: "2026-11-17",
  title: "Điều chỉnh giữa mùa lần 3",
  markets: [{ region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveOn: "2026-11-17" }],
}
const value = (from: string, to: string, kind: string) => ({
  changeKind: kind,
  fieldKey: "damage",
  oldValue: from,
  newValue: to,
})
const notes = {
  HERO: [
    { heroId: "hero-1", heroCode: "kaine", overallKind: "BUFF", changes: [value("100", "120", "BUFF")] },
    { heroId: "hero-2", heroCode: "ryoma", overallKind: "NERF", changes: [value("90", "80", "NERF")] },
    {
      heroId: "hero-3",
      heroCode: "allain",
      overallKind: "FIX",
      changes: [{ changeKind: "FIX", description: "Sửa lỗi" }],
    },
  ],
  ITEM: [
    { subject: { id: "item-1", code: "giay", displayName: "Giày" }, changeKinds: ["BUFF"], summary: "Giáp 10 → 20" },
  ],
}
const known = knownSubjects(
  [
    { id: "hero-1", name: "Kaine", head: { currentVersion: { url: "https://img.test/kaine.png" } } },
    { id: "hero-2", name: "Ryoma" },
  ],
  [
    {
      id: "item-1",
      content: { iconAssetId: "icon" },
      media: { icon: { currentVersion: { url: "https://img.test/giay.png" } } },
    },
  ],
)
const shared = readSharedPatch(patch, notes, known, { videos: true })

test("a place is one name in the query, beside what the address already carries", () => {
  for (const place of [
    { part: "hero", entry: "kaine" },
    { part: "fixes", entry: "allain" },
    { part: "item" },
    { part: "video" },
  ] as const)
    assert.deepEqual(readPlace(placeSearch(place, "?region=TH&hero=old")), place)
  assert.equal(placeSearch({ part: "hero", entry: "kaine" }, "?region=TH&part=item"), "?region=TH&hero=kaine")
  assert.equal(placeSearch(null, "?hero=kaine"), "")
  assert.equal(readPlace("?part=nothing"), undefined)
  assert.equal(
    patchPath({ code: "2027-s1", onTest: true }, { part: "item" }),
    "/updates/test-server?patch=2027-s1&part=item",
  )
})

test("the links of before, which named the element's id, name the same places", () => {
  assert.deepEqual(readPlaceHash("#patch-hero-kaine"), { part: "hero", entry: "kaine" })
  assert.deepEqual(readPlaceHash("#patch-item"), { part: "item" })
  assert.deepEqual(readPlaceHash("#patch-fix-allain"), { part: "fixes", entry: "allain" })
  assert.deepEqual(readPlaceHash("#wiki-patch-videos"), { part: "video" })
  assert.equal(readPlaceHash("#wiki-kit-title"), undefined)
  for (const place of [{ part: "spell", entry: "toc-bien" }, { part: "arcana" }] as const)
    assert.deepEqual(readPlaceHash(`#${placeId(place)}`), place)
})

test("a name leads to its entry, also an old one, an id or one copied with its full stop", () => {
  const place = { part: "hero", entry: "kaine" }
  for (const entry of ["kaine", "Kaine", "batman", "nguoi-doi", "hero-1", "kaine."])
    assert.deepEqual(findPlace({ part: "hero", entry }, shared, called), { place }, entry)
})

test("what a patch does not hold leads to the nearest thing it does", () => {
  // Told apart later as a fix, or the other way round.
  assert.deepEqual(findPlace({ part: "hero", entry: "allain" }, shared, called).place, {
    part: "fixes",
    entry: "allain",
  })
  assert.deepEqual(findPlace({ part: "fixes", entry: "ryoma" }, shared, called).place, { part: "hero", entry: "ryoma" })
  const gone = { part: "hero", entry: "omen" } as const
  assert.deepEqual(findPlace(gone, shared, called), { place: { part: "hero" }, missing: gone })
  const nothing = { part: "arcana", entry: "do" } as const
  assert.deepEqual(findPlace(nothing, shared, called), { place: null, missing: nothing })
  assert.deepEqual(findPlace({ part: "spell" }, shared, called), { place: null, missing: { part: "spell" } })
})

test("an entry a patch lists twice has an address for each", () => {
  const name = entryNamer()
  assert.deepEqual([name("hero", "airi"), name("hero", "airi"), name("fixes", "airi")], ["airi", "airi-2", "airi"])
})

test("a patch is found by its code or id, and an unknown day leads to the nearest one", () => {
  const patches = [patch, { id: "patch-2", code: "2027-s1" }, { id: "patch-3", code: "2026-09-29" }]
  assert.equal(findPatch("2026-11-17).", patches)?.id, "patch-1")
  assert.equal(findPatch("PATCH-2", patches)?.code, "2027-s1")
  assert.equal(findPatch("2026-11-18", patches), undefined)
  assert.equal(nearestPatch("2026-11-18", patches, () => null)?.code, "2026-11-17")
  assert.equal(
    nearestPatch("2027-s9", patches, () => null),
    undefined,
  )
})

test("each link tells of what it opens", () => {
  const hero = { part: "hero", entry: "kaine" } as const
  const lines = sharedLines(sharedEntry(shared, hero)!, [], "vi-VN")
  const one = sharedPatchMeta(shared, hero, "vi-VN", { lines })
  assert.equal(one.heading, "Kaine — Điều chỉnh giữa mùa lần 3")
  assert.equal(one.path, "/updates/2026-11-17?hero=kaine")
  assert.match(one.description, /^Tăng sức mạnh\..*100 → 120/)
  assert.equal(one.card?.url, "/share/patch/vi/2026-11-17.jpg?hero=kaine")

  const part = sharedPatchMeta(shared, { part: "hero" }, "vi-VN")
  assert.equal(part.heading, "Tướng thay đổi — Điều chỉnh giữa mùa lần 3")
  assert.equal(part.description, "Kaine mạnh lên. Ryoma yếu đi")
  assert.equal(sharedPatchMeta(shared, null, "vi-VN").path, "/updates/2026-11-17")
})

test("a card shows the entries with their pictures and what became of them", () => {
  const whole = patchCard(shared, null, "vi-VN")
  assert.deepEqual(
    whole.counts.map(({ label, count }) => `${label} ${count}`),
    ["Tướng 2", "Trang bị 1", "Sửa lỗi 1"],
  )
  assert.equal(whole.day, "17/11/2026")
  assert.deepEqual(
    whole.faces.map((face) => face.name),
    ["Kaine", "Ryoma"],
  )
  assert.equal(whole.scene, "hand")
  const items = patchCard(shared, { part: "item" }, "en-US")
  assert.equal(items.title, "Equipment changes")
  assert.equal(items.scene, "loot")
  assert.equal(items.faces[0]?.image, "https://img.test/giay.png")
})

test("a patch is told in sentences that name a few and count the rest", () => {
  const heroes = (kind: string, ...names: string[]) => names.map((name) => ({ part: "hero", kind, name }))
  const entries = [...heroes("NERF", "Toro"), ...heroes("BUFF", "Ata", "Amily", "Roxie", "D'Arcy", "Yorn")]
  assert.equal(toldChanges(entries, "vi-VN"), "Ata, Amily, Roxie và 2 tướng nữa mạnh lên. Toro yếu đi")
  assert.equal(toldChanges(entries, "en-US"), "Stronger: Ata, Amily, Roxie and 2 more. Weaker: Toro")
  assert.equal(toldChanges(heroes("BUFF", "A", "B", "C", "D"), "en-US"), "Stronger: A, B, C, D")
  assert.equal(toldChanges([{ part: "item", kind: "ADDED", name: "Giày" }], "vi-VN"), "Mới có Giày")
})
