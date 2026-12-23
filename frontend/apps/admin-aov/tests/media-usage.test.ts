import assert from "node:assert/strict"
import test from "node:test"
import { usagePlaces, type MediaUsageItem } from "../src/features/media/model/media-usage"

const usage = (overrides: Partial<MediaUsageItem>): MediaUsageItem => ({
  ownerDomain: "HERO",
  ownerType: "HERO",
  ownerId: "hero",
  revisionId: "revision",
  propertyRole: "SKIN_ART:celestial",
  scope: "CURRENT",
  shown: true,
  ownerName: "Airi",
  partName: "Celestial Airi",
  ...overrides,
})

test("a place repeated across revisions is one place with its strongest use", () => {
  const [place, ...others] = usagePlaces([
    usage({ scope: "HISTORICAL", revisionId: "old" }),
    usage({ scope: "HISTORICAL", revisionId: "older" }),
    usage({ scope: "DRAFT", revisionId: "draft" }),
    usage({ scope: "CURRENT", revisionId: "now" }),
  ])
  assert.deepEqual(others, [])
  assert.equal(place!.state, "SHOWN")
  assert.equal(place!.title, "Airi › Celestial Airi")
  assert.equal(place!.detail, "Trang phục › Ảnh nền")
  assert.equal(place!.draft, 1)
  assert.equal(place!.historical, 2)
  assert.equal(place!.href, "/hero/hero?revision=now&tab=skins&skin=celestial")
  assert.equal(place!.note, null)
})

test("a skin head only counts as shown where the Wiki really draws it", () => {
  const [stored] = usagePlaces([usage({ propertyRole: "SKIN_HEAD:celestial", shown: false })])
  assert.equal(stored!.state, "STORED_ONLY")
  assert.match(stored!.note!, /chỉ còn lưu mã/)

  const [fallback] = usagePlaces([usage({ propertyRole: "SKIN_HEAD:celestial", shown: true })])
  assert.equal(fallback!.state, "SHOWN")
  assert.match(fallback!.note!, /chưa có chân dung/)
})

test("an unchosen image option and a pending import keep the id without showing the image", () => {
  const [option] = usagePlaces([usage({ propertyRole: "HEAD", shown: false })])
  assert.equal(option!.state, "STORED_ONLY")
  assert.match(option!.note!, /Ảnh bổ sung/)
  const [pending] = usagePlaces([
    usage({
      ownerType: "HERO_UPLOAD_SESSION",
      propertyRole: "Pending import",
      scope: "DRAFT",
      shown: false,
      revisionId: null,
      ownerName: null,
      partName: null,
    }),
  ])
  assert.equal(pending!.detail, "Đang chờ nhập")
  assert.equal(pending!.href, null)
})

test("places link to the screen that shows them, strongest first", () => {
  const places = usagePlaces([
    usage({ ownerType: "ITEM", ownerId: "sword", propertyRole: "ICON", scope: "DRAFT", ownerName: "Kiếm" }),
    usage({ propertyRole: "SKILL_ICON:skill-1", partName: "Chiêu 1" }),
    usage({ ownerType: "USER_PROFILE", ownerId: "me", propertyRole: "AVATAR", ownerName: null, revisionId: null }),
    usage({ propertyRole: "SPLASH", scope: "HISTORICAL" }),
  ])
  assert.deepEqual(
    places.map((place) => [place.state, place.href]),
    [
      ["SHOWN", "/hero/hero?revision=revision&tab=skills&skill=skill-1"],
      ["SHOWN", "/users/me"],
      ["DRAFT_ONLY", "/items?item=sword"],
      ["HISTORY_ONLY", "/hero/hero?revision=revision&tab=media"],
    ],
  )
})

test("a place outside the heroes is called by its own name, not by its kind", () => {
  const [item] = usagePlaces([
    usage({ ownerType: "ITEM", ownerId: "sword", propertyRole: "ICON", ownerName: "Kiếm", partName: null }),
  ])
  assert.equal(item!.title, "Kiếm")
  assert.equal(item!.detail, "Trang bị › Icon")

  const [unnamed] = usagePlaces([
    usage({ ownerType: "ITEM", ownerId: "sword", propertyRole: "ICON", ownerName: null, partName: null }),
  ])
  assert.equal(unnamed!.title, "Trang bị")
  assert.equal(unnamed!.detail, "Icon")
})

test("a glossary clip and its still lead to the term they show", () => {
  const term = { ownerDomain: "TERMINOLOGY", ownerType: "TERM", ownerId: "row", revisionId: null, partName: null }
  const places = usagePlaces([
    usage({ ...term, propertyRole: "CLIP:toc-danh", ownerName: "Tốc đánh" }),
    usage({ ...term, propertyRole: "CLIP_STILL:toc-danh", ownerName: "Tốc đánh" }),
  ])
  assert.deepEqual(
    places.map(({ title, detail, href, state }) => [title, detail, href, state]),
    [
      ["Tốc đánh", "Thuật ngữ › Clip", "/terminology?term=toc-danh", "SHOWN"],
      ["Tốc đánh", "Thuật ngữ › Ảnh chờ của clip", "/terminology?term=toc-danh", "SHOWN"],
    ],
  )
})
