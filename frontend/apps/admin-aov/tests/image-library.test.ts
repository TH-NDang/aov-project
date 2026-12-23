import assert from "node:assert/strict"
import { test } from "node:test"
import type { LibraryImage } from "../src/features/media/api/image-library-api"
import {
  creditOf,
  EMPTY_CREDIT,
  imageCaption,
  imageLink,
  imageName,
  imageTotals,
  kindsWithImages,
  needsSource,
  nextImage,
  readImageFilter,
} from "../src/features/media/model/image-library"

const image = (id: string, over: Partial<LibraryImage> = {}) =>
  ({
    id,
    semanticType: "ITEM_ICON",
    state: "ACTIVE",
    currentVersionId: `${id}-v`,
    sources: [],
    ...over,
  }) as LibraryImage
const credited = { type: "OFFICIAL", label: "Trang chủ", ownerName: "Garena" }
const use = (ownerType: string, ownerName: string | null, partName: string | null, propertyRole = "ICON") => ({
  state: "SHOWN" as const,
  current: 1,
  draft: 0,
  historical: 0,
  stored: 0,
  competition: 0,
  place: {
    ownerDomain: ownerType,
    ownerType,
    ownerId: "owner",
    revisionId: null,
    propertyRole,
    scope: "CURRENT" as const,
    shown: true,
    ownerName,
    partName,
  },
})

test("an image waits for a source only while it is shown, has a file and belongs to no reader", () => {
  assert.equal(needsSource(image("a")), true)
  assert.equal(needsSource(image("a", { sources: [credited] })), false)
  assert.equal(needsSource(image("a", { state: "BLOCKED" })), false)
  assert.equal(needsSource(image("a", { currentVersionId: null })), false)
  assert.equal(needsSource(image("a", { semanticType: "USER_AVATAR" })), false)
})

test("the work goes on with the next image down the list, else with the nearest above", () => {
  const images = [image("a"), image("b"), image("c", { sources: [credited] }), image("d")]

  assert.equal(nextImage(images, new Set(["a", "b"]))?.id, "d")
  assert.equal(nextImage(images, new Set(["d"]))?.id, "b")
  assert.equal(nextImage(images, new Set(["a", "b", "d"])), undefined)
})

test("a tile names the skin alone and the pane names it after its hero", () => {
  const skin = image("a", { usage: use("HERO", "Airi", "Bạch Kiemono", "SKIN_ART:kiemono") })

  assert.equal(imageCaption(skin), "Bạch Kiemono")
  assert.equal(imageName(skin), "Airi › Bạch Kiemono")
  assert.equal(imageCaption(image("b", { usage: use("ITEM", "Kiếm truy hồn", null) })), "Kiếm truy hồn")
})

test("an image nothing uses says so, and one not looked up yet goes by its kind", () => {
  const unused = image("a", { usage: { ...use("ITEM", null, null), state: "NONE", place: null } })

  assert.equal(imageCaption(unused), "Không dùng")
  assert.equal(imageCaption(image("b")), imageName(image("b")))
})

test("the kinds listed are the ones that hold an image, and the open one although it ran empty", () => {
  const counts = {
    ITEM_ICON: { total: 100, needsCredit: 86 },
    HERO_HEAD: { total: 128, needsCredit: 0 },
    SPELL_ICON: { total: 12, needsCredit: 5 },
  }
  const kinds = (missing: boolean, open: string) =>
    kindsWithImages(counts, missing, open).map(({ type, count }) => [type, count])

  assert.deepEqual(kinds(true, ""), [
    ["ITEM_ICON", 86],
    ["SPELL_ICON", 5],
  ])
  assert.deepEqual(kinds(true, "HERO_HEAD")[0], ["HERO_HEAD", 0])
  assert.equal(kinds(false, "").length, 3)
  assert.deepEqual(imageTotals(counts, ""), { all: 240, missing: 91 })
  assert.deepEqual(imageTotals(counts, "SPELL_ICON"), { all: 12, missing: 5 })
})

test("a source used before is sent as it was recorded, and none chosen is a problem", () => {
  const used = { type: "OFFICIAL", label: "Trang chủ", ownerName: "Garena", images: 12 }

  assert.deepEqual(creditOf({ ...EMPTY_CREDIT, used }, false), {
    source: { type: "OFFICIAL", label: "Trang chủ", ownerName: "Garena" },
  })
  assert.ok("problem" in creditOf(EMPTY_CREDIT, false))
})

test("a typed source needs its owner and origin, and a link only when it is a web address", () => {
  const typed = (text: Partial<(typeof EMPTY_CREDIT)["typed"]>, ownerOnly = false) =>
    creditOf({ used: null, typing: true, typed: { ...EMPTY_CREDIT.typed, ...text } }, ownerOnly)

  assert.ok("problem" in typed({ label: "Trang chủ" }))
  assert.ok("problem" in typed({ ownerName: "Garena" }))
  assert.ok("problem" in typed({ ownerName: "Garena", label: "Trang chủ", url: "javascript:alert(1)" }))
  assert.deepEqual(typed({ ownerName: " Garena ", label: " Trang chủ ", url: "" }), {
    source: { type: "OTHER", label: "Trang chủ", ownerName: "Garena", url: null },
  })
  assert.ok("source" in typed({ ownerName: "Garena" }, true), "Images that know their origin only need the owner")
})

test("the address decides what is listed, and says nothing about sources until someone chose", () => {
  const read = (text: string, opensMissing = true) => readImageFilter(new URLSearchParams(text), opensMissing)

  assert.deepEqual(read(""), { type: "", missing: true, usage: "", q: "" })
  assert.equal(read("", false).missing, false)
  assert.equal(read("needsCredit=false").missing, false)
  assert.equal(read("needsCredit=true", false).missing, true)
  assert.deepEqual(read("type=ITEM_ICON&usage=NONE&q=%20kiem%20"), {
    type: "ITEM_ICON",
    missing: true,
    usage: "NONE",
    q: "kiem",
  })
  assert.equal(read("usage=SOMETHING").usage, "")
})

test("a link keeps the filter and leaves out what was emptied", () => {
  const params = new URLSearchParams("type=ITEM_ICON&asset=a&credit=true")

  assert.equal(imageLink(params, { asset: "b", credit: "" }).toString(), "type=ITEM_ICON&asset=b")
  assert.equal(params.get("asset"), "a")
})
